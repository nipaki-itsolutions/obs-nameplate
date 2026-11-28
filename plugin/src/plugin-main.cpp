/*
Nameplate - Lower Thirds for OBS
Copyright (C) 2026 Nicko

This program is free software; you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation; either version 2 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License along
with this program. If not, see <https://www.gnu.org/licenses/>
*/

/*
 * What the native plugin adds on top of the web build:
 *  - the Nameplate dock (an OBS browser panel showing the bundled web/dock.html), shown on first run;
 *  - global hotkeys in OBS Settings → Hotkeys ("Show slot with hotkey 1–9", "Hide"), forwarded to the dock;
 *  - the Nameplate source in the + menu (nameplate-source.cpp);
 *  - a real Save window for Export (save-server.cpp);
 *  - settings windows as modals over OBS (modal.cpp);
 *  - "Open as window": the same page moved from the dock into a normal window (snaps to screen edges).
 * The dock talks to the renderer exactly like the web build (BroadcastChannel / localStorage), so the web
 * code stays the single source of truth.
 */

#include <obs-module.h>
#include <obs-frontend-api.h>
#include <util/platform.h>

#include <QCloseEvent>
#include <QDockWidget>
#include <QLabel>
#include <QMainWindow>
#include <QPushButton>
#include <QPointer>
#include <QString>
#include <QUrl>
#include <QVBoxLayout>
#include <QWidget>

#include <string>

#include "browser-panel.hpp"
#include "nameplate.h"
#include "plugin-support.h"

OBS_DECLARE_MODULE()
OBS_MODULE_USE_DEFAULT_LOCALE("obs-nameplate", "en-US")

MODULE_EXPORT const char *obs_module_description(void)
{
	return obs_module_text("Description");
}

static const char *DOCK_ID = "nameplate-dock";

static QPointer<QWidget> dock_host;      // lives inside the OBS dock; the browser goes in once OBS has loaded
static QPointer<QWidget> dock_widget; // the QCefWidget (held as QWidget: its meta-object lives in obs-browser)
static QCefWidget *dock_browser(void)
{
	return static_cast<QCefWidget *>(dock_widget.data());
}

/* ---------- helpers ---------- */

std::string nameplate_web_url(const char *page)
{
	std::string rel = std::string("web/") + page;
	char *file = obs_module_file(rel.c_str());
	if (!file)
		return "";
	char *abs = os_get_abs_path_ptr(file); // the data path can be relative to obs64.exe
	QString local = QString::fromUtf8(abs ? abs : file);
	bfree(abs);
	bfree(file);
	return QUrl::fromLocalFile(local).toString(QUrl::FullyEncoded).toStdString();
}

static obs_data_t *load_config(const char *name)
{
	char *path = obs_module_config_path(name);
	obs_data_t *data = path ? obs_data_create_from_json_file_safe(path, "bak") : nullptr;
	bfree(path);
	return data ? data : obs_data_create();
}

static void save_config(obs_data_t *data, const char *name)
{
	char *dir = obs_module_config_path("");
	if (dir) {
		os_mkdirs(dir);
		bfree(dir);
	}
	char *path = obs_module_config_path(name);
	if (path) {
		obs_data_save_json_safe(data, path, "tmp", "bak");
		bfree(path);
	}
}

std::string nameplate_get_setting(const char *name)
{
	obs_data_t *settings = load_config("settings.json");
	std::string value = obs_data_get_string(settings, name);
	obs_data_release(settings);
	return value;
}

void nameplate_set_setting(const char *name, const std::string &value)
{
	obs_data_t *settings = load_config("settings.json");
	obs_data_set_string(settings, name, value.c_str());
	save_config(settings, "settings.json");
	obs_data_release(settings);
}

/* Run JavaScript in the dock page (from any thread). */
static void run_in_dock(const std::string &js)
{
	QWidget *host = dock_host;
	if (!host)
		return;
	QMetaObject::invokeMethod(
		host,
		[js]() {
			if (QCefWidget *b = dock_browser())
				b->executeJavaScript(js);
		},
		Qt::QueuedConnection);
}

/* ---------- hotkeys (OBS Settings → Hotkeys) ---------- */

static const int HOTKEY_COUNT = 10; // 0 = Hide, 1–9 = show the slot whose dock hotkey ends in that digit
static obs_hotkey_id hotkeys[HOTKEY_COUNT];

static std::string hotkey_key(int i)
{
	return i == 0 ? "hide" : "show" + std::to_string(i);
}

static void hotkey_pressed(void *data, obs_hotkey_id, obs_hotkey_t *, bool pressed)
{
	if (!pressed)
		return;
	int n = (int)(intptr_t)data;
	run_in_dock(n == 0 ? "window.nameplateNative && nameplateNative.hotkey('hide')"
			   : "window.nameplateNative && nameplateNative.hotkey('show', " + std::to_string(n) + ")");
}

static void register_hotkeys(void)
{
	obs_data_t *saved = load_config("hotkeys.json");
	for (int i = 0; i < HOTKEY_COUNT; i++) {
		std::string name = "nameplate." + hotkey_key(i);
		QString desc = i == 0 ? QString::fromUtf8(obs_module_text("Hotkey.Hide"))
				      : QString::fromUtf8(obs_module_text("Hotkey.Show")).arg(i);
		hotkeys[i] = obs_hotkey_register_frontend(name.c_str(), desc.toUtf8().constData(), hotkey_pressed,
							  (void *)(intptr_t)i);
		obs_data_array_t *keys = obs_data_get_array(saved, hotkey_key(i).c_str());
		if (keys) {
			obs_hotkey_load(hotkeys[i], keys);
			obs_data_array_release(keys);
		}
	}
	obs_data_release(saved);
}

static void save_hotkeys(void)
{
	obs_data_t *data = obs_data_create();
	for (int i = 0; i < HOTKEY_COUNT; i++) {
		if (hotkeys[i] == OBS_INVALID_HOTKEY_ID)
			continue;
		obs_data_array_t *keys = obs_hotkey_save(hotkeys[i]);
		obs_data_set_array(data, hotkey_key(i).c_str(), keys);
		obs_data_array_release(keys);
	}
	save_config(data, "hotkeys.json");
	obs_data_release(data);
}

/* ---------- dock ---------- */

static void create_dock_host(void)
{
	auto *host = new QWidget();
	auto *layout = new QVBoxLayout(host);
	layout->setContentsMargins(0, 0, 0, 0);
	host->setMinimumSize(300, 300);
	if (!obs_frontend_add_dock_by_id(DOCK_ID, obs_module_text("DockTitle"), host)) {
		obs_log(LOG_WARNING, "could not add the Nameplate dock");
		delete host;
		return;
	}
	dock_host = host;
}

static QPointer<QWidget> np_window;   // "Open as window": the top-level window holding the page, if open
static QPointer<QWidget> placeholder; // shown in the dock while the page is in its own window

/* Runs after each page load (and right away when the window mode changes): tells the web code what the
   plugin offers. */
static std::string host_script(void)
{
	return std::string("window.nameplateHost = { native: true, version: '") + PLUGIN_VERSION + "', saveUrl: '" +
	       nameplate_save_url() + "', modalUrl: '" + nameplate_modal_url() + "', windowUrl: '" +
	       nameplate_window_url() + "', openUrl: '" + nameplate_open_url() + "', inWindow: " + (np_window ? "true" : "false") +
	       " }; window.dispatchEvent(new Event('nameplate-host'));";
}

static void create_dock_browser(void)
{
	if (!dock_host || dock_widget)
		return;
	QCef *cef = obs_browser_init_panel();
	std::string url = nameplate_web_url("dock.html");
	if (!cef || url.empty()) {
		obs_log(LOG_WARNING, "browser panels unavailable (%s)", cef ? "dock.html missing" : "no obs-browser");
		auto *label = new QLabel(QString::fromUtf8(obs_module_text("NoBrowser")), dock_host);
		label->setWordWrap(true);
		label->setMargin(12);
		dock_host->layout()->addWidget(label);
		return;
	}
	cef->init_browser();
	cef->wait_for_browser_init();
	QCefWidget *browser = cef->create_widget(dock_host, url, nullptr);
	if (!browser)
		return;
	dock_widget = browser;
	browser->allowAllPopups(true); // the settings windows are pop-ups (window.open)
	browser->setStartupScript(host_script());
	dock_host->layout()->addWidget(browser);
	// For support with future OBS versions: which browser-panel API and OBS this runs on (built against OBS 31.1).
	obs_log(LOG_INFO, "dock ready: %s (OBS %s, browser panel API %d)", url.c_str(), obs_get_version_string(),
		obs_browser_qcef_version());
}

/* ---------- "Open as window" ---------- */

static QDockWidget *nameplate_dock(void)
{
	auto *main = static_cast<QMainWindow *>(obs_frontend_get_main_window());
	return main ? main->findChild<QDockWidget *>(DOCK_ID) : nullptr;
}

static void announce_mode(void)
{
	if (QCefWidget *b = dock_browser()) {
		b->setStartupScript(host_script());
		b->executeJavaScript(host_script());
	}
}

namespace {
/* A normal top-level window (real Windows frame: Aero Snap, Win+Arrow, maximise). Closing it puts the page
   back into the dock. */
class NameplateWindow : public QWidget {
public:
	NameplateWindow() : QWidget(nullptr, Qt::Window) {}

protected:
	void closeEvent(QCloseEvent *event) override
	{
		nameplate_back_to_dock();
		QWidget::closeEvent(event);
	}
};
} // namespace

QWidget *nameplate_owner_window(void)
{
	if (np_window && np_window->isVisible())
		return np_window;
	return static_cast<QWidget *>(obs_frontend_get_main_window());
}

void nameplate_open_window(void)
{
	QWidget *browser = dock_widget;
	if (!browser || !dock_host)
		return;
	if (np_window) {
		np_window->showNormal();
		np_window->raise();
		np_window->activateWindow();
		return;
	}
	auto *win = new NameplateWindow();
	win->setWindowTitle(QString::fromUtf8(obs_module_text("WindowTitle")));
	win->setAttribute(Qt::WA_DeleteOnClose);
	win->setMinimumSize(320, 360);
	auto *layout = new QVBoxLayout(win);
	layout->setContentsMargins(0, 0, 0, 0);
	QByteArray geometry = QByteArray::fromBase64(QByteArray::fromStdString(nameplate_get_setting("window_geometry")));
	if (geometry.isEmpty() || !win->restoreGeometry(geometry)) {
		win->resize(1100, 760); // wide enough for the two-column layout (820 px +)
		if (QWidget *main = static_cast<QWidget *>(obs_frontend_get_main_window()))
			win->move(main->geometry().center() - win->rect().center());
	}
	// move the page (not a copy: one page owns the saved data) from the dock into the window
	dock_host->layout()->removeWidget(browser);
	layout->addWidget(browser);
	browser->show();
	if (!placeholder) {
		auto *ph = new QWidget(dock_host);
		auto *pl = new QVBoxLayout(ph);
		auto *label = new QLabel(QString::fromUtf8(obs_module_text("Window.InDock")), ph);
		label->setWordWrap(true);
		auto *back = new QPushButton(QString::fromUtf8(obs_module_text("Window.Back")), ph);
		QObject::connect(back, &QPushButton::clicked, []() { nameplate_back_to_dock(); });
		pl->addWidget(label);
		pl->addWidget(back);
		pl->addStretch(1);
		dock_host->layout()->addWidget(ph);
		placeholder = ph;
	}
	placeholder->show();
	np_window = win;
	win->show();
	if (QDockWidget *dock = nameplate_dock())
		dock->hide(); // the window replaces it; Docks → Nameplate shows the "Back to dock" button
	nameplate_set_setting("in_window", "1");
	announce_mode();
}

void nameplate_back_to_dock(void)
{
	QWidget *win = np_window;
	QWidget *browser = dock_widget;
	if (!win)
		return;
	np_window = nullptr; // first, so the close below doesn't come back here
	nameplate_set_setting("window_geometry", win->saveGeometry().toBase64().toStdString());
	nameplate_set_setting("in_window", "");
	if (browser && dock_host) {
		win->layout()->removeWidget(browser);
		if (placeholder)
			placeholder->hide();
		dock_host->layout()->addWidget(browser);
		browser->show();
	}
	if (win->isVisible())
		win->close();
	if (QDockWidget *dock = nameplate_dock()) {
		dock->show();
		dock->raise();
	}
	announce_mode();
}

void nameplate_toggle_window(void)
{
	if (np_window)
		nameplate_back_to_dock();
	else
		nameplate_open_window();
}

/* First run: put the dock on the right of the OBS window so people find it. Later runs keep the user's layout. */
static void show_dock_first_time(void)
{
	obs_data_t *settings = load_config("settings.json");
	if (!obs_data_get_bool(settings, "dock_shown")) {
		auto *main = static_cast<QMainWindow *>(obs_frontend_get_main_window());
		QDockWidget *dock = main ? main->findChild<QDockWidget *>(DOCK_ID) : nullptr;
		if (dock) {
			dock->setFloating(false);
			main->addDockWidget(Qt::RightDockWidgetArea, dock);
			dock->show();
			obs_data_set_bool(settings, "dock_shown", true);
			save_config(settings, "settings.json");
		}
	}
	obs_data_release(settings);
}

static void on_frontend_event(enum obs_frontend_event event, void *)
{
	if (event == OBS_FRONTEND_EVENT_FINISHED_LOADING) {
		nameplate_start_save_server();
		nameplate_install_modal_hook();
		create_dock_browser();
		show_dock_first_time();
		if (!nameplate_get_setting("in_window").empty())
			nameplate_open_window(); // it was in its own window when OBS closed
	} else if (event == OBS_FRONTEND_EVENT_EXIT) {
		save_hotkeys();
		if (np_window) { // keep "in a window" for next time, but hand the page back to the dock for shutdown
			nameplate_back_to_dock();
			nameplate_set_setting("in_window", "1");
		}
		if (QCefWidget *b = dock_browser())
			b->closeBrowser();
		nameplate_remove_modal_hook();
		nameplate_release_modals();
		nameplate_stop_save_server();
	}
}

static void on_frontend_save(obs_data_t *, bool saving, void *)
{
	if (saving)
		save_hotkeys();
}

/* ---------- module ---------- */

bool obs_module_load(void)
{
	for (int i = 0; i < HOTKEY_COUNT; i++)
		hotkeys[i] = OBS_INVALID_HOTKEY_ID;
	nameplate_register_source();
	register_hotkeys();
	create_dock_host();
	obs_frontend_add_tools_menu_item(obs_module_text("Menu.Window"), [](void *) { nameplate_toggle_window(); }, nullptr);
	obs_frontend_add_event_callback(on_frontend_event, nullptr);
	obs_frontend_add_save_callback(on_frontend_save, nullptr);
	obs_log(LOG_INFO, "loaded (version %s)", PLUGIN_VERSION);
	return true;
}

void obs_module_unload(void)
{
	obs_frontend_remove_event_callback(on_frontend_event, nullptr);
	obs_frontend_remove_save_callback(on_frontend_save, nullptr);
	for (int i = 0; i < HOTKEY_COUNT; i++)
		if (hotkeys[i] != OBS_INVALID_HOTKEY_ID)
			obs_hotkey_unregister(hotkeys[i]);
	obs_log(LOG_INFO, "unloaded");
}
