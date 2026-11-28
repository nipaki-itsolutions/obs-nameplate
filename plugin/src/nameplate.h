/*
Nameplate - Lower Thirds for OBS
Copyright (C) 2026 Nicko

This program is free software; you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation; either version 2 of the License, or
(at your option) any later version.
*/

#pragma once

#include <string>

class QString;
class QWidget;

/* file:/// URL of a page in the bundled web build (data/web/<page>), or "" if it is missing. */
std::string nameplate_web_url(const char *page);

/* Registers the "Nameplate" source (Sources → + → Nameplate). */
void nameplate_register_source(void);

/* Small plugin settings (plugin config settings.json). */
std::string nameplate_get_setting(const char *name);
void nameplate_set_setting(const char *name, const std::string &value);

/* Local "Save as" helper for Export (save-server.cpp). The URL includes a random key; "" if not running. */
void nameplate_start_save_server(void);
void nameplate_stop_save_server(void);
std::string nameplate_save_url(void);
std::string nameplate_modal_url(void);
std::string nameplate_window_url(void);
std::string nameplate_open_url(void);

/* Settings windows as modals over OBS (modal.cpp, Windows): find the window with this title, centre it over
   OBS without a title bar, dim and block OBS until it closes. */
void nameplate_make_modal(const QString &title);
void nameplate_release_modals(void);
void nameplate_modal_closing(const QString &title); // the page is about to close this modal
void nameplate_install_modal_hook(void); // keeps new pop-ups invisible until they are modals (no flash)
void nameplate_remove_modal_hook(void);

/* "Open as window" (plugin-main.cpp): move the page between the dock and its own top-level window. */
void nameplate_open_window(void);
void nameplate_back_to_dock(void);
void nameplate_toggle_window(void);
QWidget *nameplate_owner_window(void); // the Nameplate window if open, else the OBS main window
