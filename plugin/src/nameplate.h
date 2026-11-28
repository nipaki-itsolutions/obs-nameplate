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
