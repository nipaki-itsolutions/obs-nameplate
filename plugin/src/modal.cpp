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
 *
 * No flash of the normal window first: a WinEvent hook (in-context, so it runs while the window is being
 * created) makes every new browser pop-up of this process invisible. A timer on the UI thread then looks at
 * its title: "Nameplate – …" windows are turned into the modal while still invisible, and shown once the page
 * says its styles are loaded (the /modal request, sent after dock.css has loaded) — so there is no white page
 * either; at most 0.8 s later in any case. Any other pop-up (other plugins' docks) is shown again as soon as
 * its title is known (at most 1.5 s).
 */

#include <obs-module.h>
#include <obs-frontend-api.h>

#include <QApplication>
#include <QPointer>
#include <QString>
#include <QTimer>
#include <QWidget>

#include <algorithm>
#include <map>
#include <memory>
#include <mutex>
#include <set>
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
	bool already;  // a window with this title is already a modal (the hook got there first)
	HWND existing; // that window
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
			if (m == hwnd) {
				ctx->already = true;
				ctx->existing = hwnd;
				return TRUE; // already ours: keep looking (a second window can share a title)
			}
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

/* Give OBS back. When the page tells us BEFORE it closes the window (/release), OBS is enabled while the modal
   still exists, so Windows hands focus straight back to OBS — no flash. The timer path (window already gone,
   focus went to another app) has to pull OBS to the front itself. */
void release_obs(bool bring_to_front)
{
	for (HWND h : disabled)
		if (IsWindow(h))
			EnableWindow(h, TRUE);
	disabled.clear();
	if (dim) {
		dim->hide(); // at once, not at the next event loop turn
		dim->deleteLater();
	}
	if (watch)
		watch->stop();
	if (bring_to_front)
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
		release_obs(true);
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

/* ---------- hide new pop-ups until we know what they are ---------- */

const wchar_t *TITLE_PREFIX = L"Nameplate \u2013 "; // "Nameplate – " (all settings window titles, see dock.js WIN)
std::mutex pending_mutex;
std::vector<std::pair<HWND, ULONGLONG>> pending; // new pop-ups kept invisible, with the time they were created
HWINEVENTHOOK create_hook = nullptr;
QTimer *sweeper = nullptr;
std::map<HWND, ULONGLONG> waiting; // our modals, styled but still invisible: since when
std::set<HWND> ready;              // the page said its styles are loaded (/modal request)
const ULONGLONG REVEAL_TIMEOUT = 800; // ms: show anyway if the page never says so

void set_invisible(HWND hwnd, bool invisible)
{
	LONG_PTR ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
	if (invisible) {
		SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED);
		SetLayeredWindowAttributes(hwnd, 0, 0, LWA_ALPHA);
	} else if (ex & WS_EX_LAYERED) {
		SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex & ~WS_EX_LAYERED); // back to a normal window (no alpha at all)
		RedrawWindow(hwnd, nullptr, nullptr, RDW_INVALIDATE | RDW_ALLCHILDREN | RDW_FRAME | RDW_UPDATENOW);
	}
}

/* Runs on the thread that creates the window (in-context hook), before it is shown. Keep it short. */
void CALLBACK on_window_created(HWINEVENTHOOK, DWORD, HWND hwnd, LONG idObject, LONG idChild, DWORD, DWORD)
{
	if (!hwnd || idObject != OBJID_WINDOW || idChild != CHILDID_SELF)
		return;
	if (GetWindowLongPtrW(hwnd, GWL_STYLE) & WS_CHILD)
		return;
	wchar_t cls[64];
	if (!GetClassNameW(hwnd, cls, 64) || wcscmp(cls, L"CefBrowserWindow") != 0)
		return; // only browser pop-ups
	set_invisible(hwnd, true);
	std::lock_guard<std::mutex> lock(pending_mutex);
	pending.emplace_back(hwnd, GetTickCount64());
}

void sweep_pending(void)
{
	std::vector<std::pair<HWND, ULONGLONG>> list;
	{
		std::lock_guard<std::mutex> lock(pending_mutex);
		list.swap(pending);
	}
	std::vector<std::pair<HWND, ULONGLONG>> keep;
	const ULONGLONG now = GetTickCount64();
	const size_t prefix = wcslen(TITLE_PREFIX);
	for (auto &item : list) {
		HWND hwnd = item.first;
		if (!IsWindow(hwnd))
			continue;
		wchar_t text[512];
		int n = GetWindowTextW(hwnd, text, 512);
		bool ours = n >= (int)prefix && wcsncmp(text, TITLE_PREFIX, prefix) == 0;
		bool other = n > 0 && !ours && wcscmp(text, L"about:blank") != 0;
		if (ours) {
			bool known = false;
			for (HWND m : modals)
				known = known || m == hwnd;
			if (!known)
				make_modal(hwnd); // styled, centred and sized while still invisible
			waiting.emplace(hwnd, now); // shown when the page is ready (see reveal_ready)
		} else if (other || now - item.second > 1500) {
			set_invisible(hwnd, false); // someone else's pop-up: show it as it was
		} else {
			keep.push_back(item);
		}
	}
	if (!keep.empty()) {
		std::lock_guard<std::mutex> lock(pending_mutex);
		pending.insert(pending.end(), keep.begin(), keep.end());
	}
	// show our modals once their page is ready (styles loaded), or after REVEAL_TIMEOUT
	for (auto it = waiting.begin(); it != waiting.end();) {
		HWND hwnd = it->first;
		if (!IsWindow(hwnd)) {
			ready.erase(hwnd);
			it = waiting.erase(it);
		} else if (ready.count(hwnd) || now - it->second > REVEAL_TIMEOUT) {
			set_invisible(hwnd, false);
			ready.erase(hwnd);
			it = waiting.erase(it);
		} else {
			++it;
		}
	}
	for (auto it = ready.begin(); it != ready.end();) // forget windows that are gone
		it = IsWindow(*it) ? std::next(it) : ready.erase(it);
}

} // namespace

void nameplate_install_modal_hook(void)
{
	if (create_hook)
		return;
	HMODULE self = nullptr;
	GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
			   reinterpret_cast<LPCWSTR>(&on_window_created), &self);
	create_hook = SetWinEventHook(EVENT_OBJECT_CREATE, EVENT_OBJECT_CREATE, self, on_window_created,
				      GetCurrentProcessId(), 0, WINEVENT_INCONTEXT);
	if (!create_hook) {
		obs_log(LOG_WARNING, "modal: window hook not available; settings windows may flash before they turn modal");
		return;
	}
	sweeper = new QTimer(); // no parent: lives as long as the hook
	sweeper->setInterval(15);
	QObject::connect(sweeper, &QTimer::timeout, sweep_pending);
	sweeper->start();
}

void nameplate_remove_modal_hook(void)
{
	if (create_hook) {
		UnhookWinEvent(create_hook);
		create_hook = nullptr;
	}
	if (sweeper) {
		sweeper->stop();
		delete sweeper;
		sweeper = nullptr;
	}
	sweep_pending(); // never leave a window invisible
	for (auto &item : waiting)
		if (IsWindow(item.first))
			set_invisible(item.first, false);
	waiting.clear();
	ready.clear();
	std::lock_guard<std::mutex> lock(pending_mutex);
	for (auto &item : pending)
		if (IsWindow(item.first))
			set_invisible(item.first, false);
	pending.clear();
}

void nameplate_make_modal(const QString &title)
{
	if (title.isEmpty())
		return;
	// The browser sets the window title a moment after the page is written: look for it for up to 3 seconds.
	auto tries = std::make_shared<int>(0);
	auto *timer = new QTimer();
	timer->setInterval(100);
	QObject::connect(timer, &QTimer::timeout, timer, [timer, tries, title]() {
		find_ctx ctx{title.toStdWString(), nullptr, false, nullptr};
		EnumWindows(find_window, reinterpret_cast<LPARAM>(&ctx));
		if (ctx.found && !ctx.already) {
			make_modal(ctx.found); // not seen by the hook (yet): style it now
			ready.insert(ctx.found);
			if (!waiting.count(ctx.found))
				set_invisible(ctx.found, false);
		} else if (ctx.already && ctx.existing) {
			ready.insert(ctx.existing); // page is ready: the sweep shows it right away
		}
		if (ctx.found || ctx.already || ++*tries >= 30) {
			if (!ctx.found && !ctx.already)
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
	release_obs(false);
}

void nameplate_modal_closing(const QString &title)
{
	const std::wstring wanted = title.toStdWString();
	for (auto it = modals.begin(); it != modals.end(); ++it) {
		wchar_t text[512];
		if (GetWindowTextW(*it, text, 512) > 0 && wanted == text) {
			modals.erase(it);
			break;
		}
	}
	if (modals.empty())
		release_obs(false); // the window is still open: Windows gives focus back to OBS when it closes
}

#else

void nameplate_make_modal(const QString &) {}
void nameplate_release_modals(void) {}
void nameplate_modal_closing(const QString &) {}
void nameplate_install_modal_hook(void) {}
void nameplate_remove_modal_hook(void) {}

#endif
