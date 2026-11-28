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
