/*
Nameplate - Lower Thirds for OBS
Copyright (C) 2026 Nicko

This program is free software; you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation; either version 2 of the License, or
(at your option) any later version.
*/

/*
 * Settings windows as modal dialogs over OBS (Windows). The dock opens its settings windows as browser
 * pop-ups (they share the dock's page, so the web code drives them). Right after opening one, the dock asks the
 * plugin (POST /modal on the local helper, see save-server.cpp) to treat the window with that title as modal:
 *   - no Windows title bar (the page has its own header with Done), centred over the OBS window;
 *   - OBS is dimmed and does not take clicks until every Nameplate settings window is closed.
 * A timer notices when the windows are gone and gives OBS back. Other platforms: nothing changes.
 */

#include <obs-module.h>
#include <obs-frontend-api.h>

#include <QApplication>
#include <QPointer>
#include <QString>
#include <QTimer>
#include <QWidget>

#include <algorithm>
#include <memory>
#include <string>
#include <vector>

#include "nameplate.h"
#include "plugin-support.h"

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>

namespace {

std::vector<HWND> modals;          // our settings windows that are open as modals
std::vector<HWND> disabled;        // OBS windows we disabled while a modal is open
QPointer<QWidget> dim;             // the dark layer over OBS
QTimer *watch = nullptr;           // no parent on purpose: it must outlive any window (see block_obs)

struct find_ctx {
	std::wstring title;
	HWND found;
};

BOOL CALLBACK find_window(HWND hwnd, LPARAM lp)
{
	auto *ctx = reinterpret_cast<find_ctx *>(lp);
	DWORD pid = 0;
	GetWindowThreadProcessId(hwnd, &pid);
	if (pid != GetCurrentProcessId() || !IsWindowVisible(hwnd))
		return TRUE;
	wchar_t text[512];
	if (GetWindowTextW(hwnd, text, 512) > 0 && ctx->title == text) {
		for (HWND m : modals)
			if (m == hwnd)
				return TRUE; // already ours: keep looking (a second window can share a title)
		ctx->found = hwnd;
		return FALSE;
	}
	return TRUE;
}

HWND main_hwnd(void) // the window the modal belongs to: the Nameplate window if open, else OBS
{
	QWidget *owner = nameplate_owner_window();
	return owner ? reinterpret_cast<HWND>(owner->winId()) : nullptr;
}

void release_obs(void)
{
	for (HWND h : disabled)
		if (IsWindow(h))
			EnableWindow(h, TRUE);
	disabled.clear();
	if (dim)
		dim->deleteLater();
	if (watch)
		watch->stop();
	if (HWND m = main_hwnd())
		SetForegroundWindow(m);
}

void check_modals(void)
{
	std::vector<HWND> open;
	for (HWND h : modals)
		if (IsWindow(h) && IsWindowVisible(h))
			open.push_back(h);
	modals.swap(open);
	if (modals.empty())
		release_obs();
}

void block_obs(void)
{
	QWidget *main = nameplate_owner_window();
	if (!main)
		return;
	if (!dim) {
		auto *layer = new QWidget(main, Qt::Tool | Qt::FramelessWindowHint | Qt::WindowDoesNotAcceptFocus);
		layer->setAttribute(Qt::WA_TransparentForMouseEvents);
		layer->setAttribute(Qt::WA_ShowWithoutActivating);
		layer->setStyleSheet("background: #000;");
		layer->setWindowOpacity(0.45);
		layer->setGeometry(main->frameGeometry());
		layer->show();
		dim = layer;
	}
	if (disabled.empty()) {
		for (QWidget *w : QApplication::topLevelWidgets()) {
			if (w == dim || !w->isVisible())
				continue;
			HWND h = reinterpret_cast<HWND>(w->winId());
			if (IsWindowEnabled(h)) {
				EnableWindow(h, FALSE);
				disabled.push_back(h);
			}
		}
	}
	if (!watch) {
		// Not parented to a window: the owner can be the Nameplate window, which is deleted when it closes —
		// a deleted timer would never give OBS back (seen in testing, 2026-11-28).
		watch = new QTimer();
		watch->setInterval(250);
		QObject::connect(watch, &QTimer::timeout, check_modals);
	}
	watch->start();
}

const int RADIUS = 12; // px; dock.css draws a border with the same radius (html.np-modal)

/* Rounded corners that work on Windows 10 too: cut the window to a rounded rectangle. */
void round_corners(HWND hwnd, int w, int h)
{
	HRGN rgn = CreateRoundRectRgn(0, 0, w + 1, h + 1, 2 * RADIUS, 2 * RADIUS);
	if (rgn && !SetWindowRgn(hwnd, rgn, TRUE)) // the window owns the region on success
		DeleteObject(rgn);
}

void make_modal(HWND hwnd)
{
	modals.push_back(hwnd);
	// The page fills the client area. Keep that size: the window loses its frame, and the page must still
	// fill it exactly (otherwise a white strip shows at the bottom and right).
	RECT client;
	GetClientRect(hwnd, &client);
	int w = client.right - client.left, h = client.bottom - client.top;
	// dialog look: no title bar, frame or border (the page has its own header, Done and a rounded border)
	LONG_PTR style = GetWindowLongPtrW(hwnd, GWL_STYLE);
	style &= ~(WS_CAPTION | WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_BORDER | WS_DLGFRAME);
	style |= WS_POPUP;
	SetWindowLongPtrW(hwnd, GWL_STYLE, style);
	LONG_PTR ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
	ex &= ~(WS_EX_DLGMODALFRAME | WS_EX_CLIENTEDGE | WS_EX_WINDOWEDGE | WS_EX_STATICEDGE);
	SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex);
	// centred over the OBS window (or the Nameplate window), kept inside its screen
	RECT owner;
	HWND m = main_hwnd();
	if (m && GetWindowRect(m, &owner)) {
		MONITORINFO mi = {sizeof(mi)};
		GetMonitorInfoW(MonitorFromWindow(m, MONITOR_DEFAULTTONEAREST), &mi);
		RECT area = mi.rcWork;
		w = (std::min)(w, (int)(area.right - area.left));
		h = (std::min)(h, (int)(area.bottom - area.top));
		int x = owner.left + ((owner.right - owner.left) - w) / 2;
		int y = owner.top + ((owner.bottom - owner.top) - h) / 2;
		x = (std::max)((int)area.left, (std::min)(x, (int)area.right - w));
		y = (std::max)((int)area.top, (std::min)(y, (int)area.bottom - h));
		block_obs();
		SetWindowPos(hwnd, HWND_TOP, x, y, w, h, SWP_FRAMECHANGED | SWP_SHOWWINDOW);
	} else {
		block_obs();
		SetWindowPos(hwnd, HWND_TOP, 0, 0, w, h, SWP_NOMOVE | SWP_FRAMECHANGED);
	}
	// the browser view inside keeps its old size unless told: make it fill the (now frameless) window
	for (HWND child = GetWindow(hwnd, GW_CHILD); child; child = GetWindow(child, GW_HWNDNEXT))
		SetWindowPos(child, nullptr, 0, 0, w, h, SWP_NOZORDER | SWP_NOACTIVATE);
	round_corners(hwnd, w, h);
	SetForegroundWindow(hwnd);
}

} // namespace

void nameplate_make_modal(const QString &title)
{
	if (title.isEmpty())
		return;
	// The browser sets the window title a moment after the page is written: look for it for up to 3 seconds.
	auto tries = std::make_shared<int>(0);
	auto *timer = new QTimer();
	timer->setInterval(100);
	QObject::connect(timer, &QTimer::timeout, timer, [timer, tries, title]() {
		find_ctx ctx{title.toStdWString(), nullptr};
		EnumWindows(find_window, reinterpret_cast<LPARAM>(&ctx));
		if (ctx.found)
			make_modal(ctx.found);
		if (ctx.found || ++*tries >= 30) {
			if (!ctx.found)
				obs_log(LOG_INFO, "modal: window not found: %s", title.toUtf8().constData());
			timer->stop();
			timer->deleteLater();
		}
	});
	timer->start();
}

void nameplate_release_modals(void)
{
	modals.clear();
	release_obs();
}

#else

void nameplate_make_modal(const QString &) {}
void nameplate_release_modals(void) {}

#endif
