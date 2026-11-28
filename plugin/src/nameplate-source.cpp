/*
Nameplate - Lower Thirds for OBS
Copyright (C) 2026 Nicko

This program is free software; you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation; either version 2 of the License, or
(at your option) any later version.
*/

/*
 * The "Nameplate" source: a wrapper around a private OBS Browser Source that shows the bundled
 * web/renderer.html at 1920×1080. Users get it from Sources → + → Nameplate, with no URL to paste.
 * Video and audio (entrance sounds) are passed through from the browser source.
 */

#include <obs-module.h>

#include <cstring>

#include "nameplate.h"
#include "plugin-support.h"

namespace {

const uint32_t WIDTH = 1920;
const uint32_t HEIGHT = 1080;

struct nameplate_source {
	obs_source_t *self;
	obs_source_t *child; // private browser_source
};

const char *np_get_name(void *)
{
	return obs_module_text("SourceName");
}

obs_data_t *browser_settings(void)
{
	obs_data_t *s = obs_data_create();
	obs_data_set_bool(s, "is_local_file", false);
	obs_data_set_string(s, "url", nameplate_web_url("renderer.html").c_str());
	obs_data_set_int(s, "width", WIDTH);
	obs_data_set_int(s, "height", HEIGHT);
	obs_data_set_bool(s, "reroute_audio", true); // entrance sounds go through OBS's mixer
	obs_data_set_bool(s, "shutdown", false);
	obs_data_set_bool(s, "restart_when_active", false);
	return s;
}

void *np_create(obs_data_t *, obs_source_t *source)
{
	auto *np = new nameplate_source{source, nullptr};
	obs_data_t *s = browser_settings();
	np->child = obs_source_create_private("browser_source", "Nameplate renderer", s);
	obs_data_release(s);
	if (!np->child)
		obs_log(LOG_WARNING, "Browser Source is not available; the Nameplate source will stay empty");
	else
		obs_source_add_active_child(source, np->child);
	return np;
}

void np_destroy(void *data)
{
	auto *np = static_cast<nameplate_source *>(data);
	if (np->child) {
		obs_source_remove_active_child(np->self, np->child);
		obs_source_release(np->child);
	}
	delete np;
}

uint32_t np_width(void *)
{
	return WIDTH;
}

uint32_t np_height(void *)
{
	return HEIGHT;
}

void np_render(void *data, gs_effect_t *)
{
	auto *np = static_cast<nameplate_source *>(data);
	if (np->child)
		obs_source_video_render(np->child);
}

void np_enum_sources(void *data, obs_source_enum_proc_t cb, void *param)
{
	auto *np = static_cast<nameplate_source *>(data);
	if (np->child)
		cb(np->self, np->child, param);
}

bool np_audio_render(void *data, uint64_t *ts_out, struct obs_source_audio_mix *audio, uint32_t mixers,
		     size_t channels, size_t)
{
	auto *np = static_cast<nameplate_source *>(data);
	obs_source_t *child = np->child;
	if (!child || obs_source_audio_pending(child))
		return false;
	uint64_t ts = obs_source_get_audio_timestamp(child);
	if (!ts)
		return false;
	struct obs_source_audio_mix child_audio;
	obs_source_get_audio_mix(child, &child_audio);
	for (size_t mix = 0; mix < MAX_AUDIO_MIXES; mix++) {
		if ((mixers & (1 << mix)) == 0)
			continue;
		for (size_t ch = 0; ch < channels; ch++)
			memcpy(audio->output[mix].data[ch], child_audio.output[mix].data[ch],
			       AUDIO_OUTPUT_FRAMES * sizeof(float));
	}
	*ts_out = ts;
	return true;
}

obs_properties_t *np_properties(void *)
{
	obs_properties_t *props = obs_properties_create();
	obs_properties_add_text(props, "info", obs_module_text("SourceInfo"), OBS_TEXT_INFO);
	return props;
}

} // namespace

void nameplate_register_source(void)
{
	struct obs_source_info info = {};
	info.id = "nameplate_source";
	info.type = OBS_SOURCE_TYPE_INPUT;
	info.output_flags = OBS_SOURCE_VIDEO | OBS_SOURCE_CUSTOM_DRAW | OBS_SOURCE_COMPOSITE |
			    OBS_SOURCE_DO_NOT_DUPLICATE; // composite = audio comes from audio_render (OBS rejects COMPOSITE + AUDIO)
	info.icon_type = OBS_ICON_TYPE_TEXT;
	info.get_name = np_get_name;
	info.create = np_create;
	info.destroy = np_destroy;
	info.get_width = np_width;
	info.get_height = np_height;
	info.video_render = np_render;
	info.enum_active_sources = np_enum_sources;
	info.enum_all_sources = np_enum_sources;
	info.audio_render = np_audio_render;
	info.get_properties = np_properties;
	obs_register_source(&info);
}
