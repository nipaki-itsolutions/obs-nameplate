/*
Nameplate - Lower Thirds for OBS
Copyright (C) 2026 Nicko

This program is free software; you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation; either version 2 of the License, or
(at your option) any later version.
*/

/*
 * A real "Save as" window for Export. OBS's browser docks can't save files (no showSaveFilePicker, downloads
 * are dropped), so the dock POSTs the package to this tiny HTTP listener on 127.0.0.1 and we show a Qt Save
 * dialog over OBS. Only the dock knows the URL: it carries a random key and reaches the page through the
 * plugin's startup script. Every write needs the user to confirm the Save dialog.
 *
 *   POST /save?key=<key>&name=<suggested file name>   body: the package text (text/plain, UTF-8)
 *   → {"ok":true,"file":"name.nameplate"} | {"cancelled":true} | {"ok":false,"error":"..."}
 *   POST /modal?key=<key>&title=<window title>         → the settings window with that title becomes a modal
 *   POST /window?key=<key>                              → page into its own window / back to the dock
 *   POST /release?key=<key>&title=<window title>       → that modal is about to close: OBS is given back first
 *   POST /open?key=<key>&url=<https link>              → opens the link in the default browser (Support link);
 *                                                        only https://ko-fi.com/ and https://github.com/ links
 */

#include <obs-module.h>
#include <obs-frontend-api.h>

#include <QByteArray>
#include <QDesktopServices>
#include <QDir>
#include <QFile>
#include <QFileDialog>
#include <QFileInfo>
#include <QHostAddress>
#include <QJsonDocument>
#include <QJsonObject>
#include <QPointer>
#include <QStandardPaths>
#include <QTcpServer>
#include <QTcpSocket>
#include <QTimer>
#include <QUrl>
#include <QUrlQuery>
#include <QUuid>
#include <QWidget>

#include <memory>

#include "nameplate.h"
#include "plugin-support.h"

namespace {

const qint64 MAX_BODY = 256LL * 1024 * 1024; // packages with fonts, logos and sounds can be big
QTcpServer *server = nullptr;
QString key;

void reply(QTcpSocket *sock, int status, const QJsonObject &body)
{
	QByteArray json = QJsonDocument(body).toJson(QJsonDocument::Compact);
	QByteArray head = "HTTP/1.1 " + QByteArray::number(status) + (status == 200 ? " OK" : " Error") +
			  "\r\nContent-Type: application/json\r\n"
			  "Access-Control-Allow-Origin: *\r\n"
			  "Access-Control-Allow-Methods: POST, OPTIONS\r\n"
			  "Access-Control-Allow-Headers: Content-Type\r\n"
			  "Access-Control-Allow-Private-Network: true\r\n"
			  "Cache-Control: no-store\r\n"
			  "Connection: close\r\n"
			  "Content-Length: " +
			  QByteArray::number(json.size()) + "\r\n\r\n";
	sock->write(head + json);
	sock->disconnectFromHost();
}

QString default_folder(void)
{
	QString dir = QString::fromStdString(nameplate_get_setting("export_dir"));
	if (dir.isEmpty() || !QDir(dir).exists())
		dir = QStandardPaths::writableLocation(QStandardPaths::DocumentsLocation);
	return dir;
}

void save_package(QTcpSocket *sock, const QUrlQuery &query, const QByteArray &body)
{
	QString name = QFileInfo(query.queryItemValue("name", QUrl::FullyDecoded)).fileName();
	if (name.isEmpty())
		name = "nameplate.nameplate";
	QPointer<QTcpSocket> guard(sock);
	auto *parent = static_cast<QWidget *>(obs_frontend_get_main_window());
	QString path = QFileDialog::getSaveFileName(parent, QString::fromUtf8(obs_module_text("Save.Title")),
						    QDir(default_folder()).filePath(name),
						    QString::fromUtf8(obs_module_text("Save.Filter")));
	if (!guard)
		return; // the dock went away while the dialog was open
	if (path.isEmpty()) {
		reply(sock, 200, {{"cancelled", true}});
		return;
	}
	QFile file(path);
	if (!file.open(QIODevice::WriteOnly | QIODevice::Truncate) || file.write(body) != body.size()) {
		obs_log(LOG_WARNING, "export: could not write %s", path.toUtf8().constData());
		reply(sock, 200, {{"ok", false}, {"error", file.errorString()}});
		return;
	}
	file.close();
	nameplate_set_setting("export_dir", QFileInfo(path).absolutePath().toStdString());
	reply(sock, 200, {{"ok", true}, {"file", QFileInfo(path).fileName()}, {"path", QDir::toNativeSeparators(path)}});
}

void handle_request(QTcpSocket *sock, const QByteArray &head, const QByteArray &body)
{
	QList<QByteArray> line = head.left(head.indexOf("\r\n")).split(' ');
	if (line.size() < 2) {
		reply(sock, 400, {{"ok", false}, {"error", "bad request"}});
		return;
	}
	const QByteArray method = line[0];
	QUrl url(QString::fromLatin1(line[1]));
	QUrlQuery query(url);
	if (method == "OPTIONS") { // CORS preflight (not expected for text/plain, but harmless)
		reply(sock, 200, {{"ok", true}});
		return;
	}
	if (key.isEmpty() || query.queryItemValue("key") != key) {
		reply(sock, 403, {{"ok", false}, {"error", "forbidden"}});
		return;
	}
	if (url.path() == "/window") { // header button: open as a window / back to the dock
		nameplate_toggle_window();
		reply(sock, 200, {{"ok", true}});
		return;
	}
	if (url.path() == "/open") { // Settings → About → Support link: open in the default browser
		QUrl link(query.queryItemValue("url", QUrl::FullyDecoded), QUrl::StrictMode);
		bool allowed = link.isValid() && link.scheme() == "https" && link.port() == -1 && link.userInfo().isEmpty() &&
			       (link.host() == "ko-fi.com" || link.host() == "github.com");
		if (allowed)
			QDesktopServices::openUrl(link);
		reply(sock, allowed ? 200 : 403, {{"ok", allowed}});
		return;
	}
	if (url.path() == "/release") { // the page is about to close a modal: give OBS back first (no flash)
		nameplate_modal_closing(query.queryItemValue("title", QUrl::FullyDecoded));
		reply(sock, 200, {{"ok", true}});
		return;
	}
	if (url.path() == "/modal") { // a settings window just opened: make it a modal over OBS (modal.cpp)
		nameplate_make_modal(query.queryItemValue("title", QUrl::FullyDecoded));
		reply(sock, 200, {{"ok", true}});
		return;
	}
	if (method != "POST" || url.path() != "/save") {
		reply(sock, 403, {{"ok", false}, {"error", "forbidden"}});
		return;
	}
	save_package(sock, query, body);
}

void accept_connection(QTcpSocket *sock)
{
	auto buf = std::make_shared<QByteArray>();
	auto done = std::make_shared<bool>(false);
	QObject::connect(sock, &QTcpSocket::disconnected, sock, &QObject::deleteLater);
	QTimer::singleShot(10 * 60 * 1000, sock, [sock]() { sock->abort(); }); // never keep a socket forever
	QObject::connect(sock, &QTcpSocket::readyRead, sock, [sock, buf, done]() {
		if (*done)
			return;
		buf->append(sock->readAll());
		qsizetype end = buf->indexOf("\r\n\r\n");
		if (end < 0) {
			if (buf->size() > 64 * 1024)
				sock->abort();
			return;
		}
		QByteArray head = buf->left(end);
		qint64 length = 0;
		for (const QByteArray &h : head.split('\n')) {
			QByteArray t = h.trimmed();
			if (t.toLower().startsWith("content-length:"))
				length = t.mid(15).trimmed().toLongLong();
		}
		if (length < 0 || length > MAX_BODY) {
			*done = true;
			reply(sock, 413, {{"ok", false}, {"error", "too large"}});
			return;
		}
		if (buf->size() - (end + 4) < length)
			return; // wait for the rest of the body
		*done = true;
		handle_request(sock, head, buf->mid(end + 4, length));
	});
}

} // namespace

void nameplate_start_save_server(void)
{
	if (server)
		return;
	server = new QTcpServer();
	if (!server->listen(QHostAddress::LocalHost, 0)) {
		obs_log(LOG_WARNING, "export: local save helper could not start (%s)",
			server->errorString().toUtf8().constData());
		delete server;
		server = nullptr;
		return;
	}
	key = QUuid::createUuid().toString(QUuid::Id128) + QUuid::createUuid().toString(QUuid::Id128);
	QObject::connect(server, &QTcpServer::newConnection, server, []() {
		while (QTcpSocket *sock = server->nextPendingConnection())
			accept_connection(sock);
	});
}

void nameplate_stop_save_server(void)
{
	if (!server)
		return;
	server->close();
	delete server;
	server = nullptr;
	key.clear();
}

std::string nameplate_modal_url(void)
{
	if (!server)
		return "";
	return "http://127.0.0.1:" + std::to_string(server->serverPort()) + "/modal?key=" + key.toStdString();
}

std::string nameplate_window_url(void)
{
	if (!server)
		return "";
	return "http://127.0.0.1:" + std::to_string(server->serverPort()) + "/window?key=" + key.toStdString();
}

std::string nameplate_open_url(void)
{
	if (!server)
		return "";
	return "http://127.0.0.1:" + std::to_string(server->serverPort()) + "/open?key=" + key.toStdString();
}

std::string nameplate_save_url(void)
{
	if (!server)
		return "";
	return "http://127.0.0.1:" + std::to_string(server->serverPort()) + "/save?key=" + key.toStdString();
}
