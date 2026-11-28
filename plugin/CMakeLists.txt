cmake_minimum_required(VERSION 3.28...3.30)

# Nameplate - Lower Thirds for OBS: native plugin.
# Based on obsproject/obs-plugintemplate (cmake/ and CMakePresets.json are copied from it unchanged).
# The plugin hosts the web build (../web) in an OBS browser dock and a "Nameplate" source.

include("${CMAKE_CURRENT_SOURCE_DIR}/cmake/common/bootstrap.cmake" NO_POLICY_SCOPE)

project(${_name} VERSION ${_version})

# Product name in the DLL's version info = the name on the installer (code signing needs one name everywhere)
string(JSON PLUGIN_DISPLAY_NAME GET ${buildspec} displayName)

# The dock needs the OBS main window (frontend API) and Qt widgets.
set(ENABLE_FRONTEND_API ON CACHE BOOL "Use obs-frontend-api for UI functionality" FORCE)
set(ENABLE_QT ON CACHE BOOL "Use Qt functionality" FORCE)

include(compilerconfig)
include(defaults)
include(helpers)

add_library(${CMAKE_PROJECT_NAME} MODULE)

find_package(libobs REQUIRED)
target_link_libraries(${CMAKE_PROJECT_NAME} PRIVATE OBS::libobs)

find_package(obs-frontend-api REQUIRED)
target_link_libraries(${CMAKE_PROJECT_NAME} PRIVATE OBS::obs-frontend-api)

find_package(Qt6 REQUIRED COMPONENTS Widgets Core Network)
target_link_libraries(${CMAKE_PROJECT_NAME} PRIVATE Qt6::Core Qt6::Widgets Qt6::Network)
target_compile_options(
  ${CMAKE_PROJECT_NAME}
  PRIVATE $<$<C_COMPILER_ID:Clang,AppleClang>:-Wno-quoted-include-in-framework-header -Wno-comma>
)
# AUTOMOC is left off: browser-panel.hpp declares Q_OBJECT classes whose meta-object code lives in obs-browser.
# We only call virtual methods and connect by signal name, so no moc output is needed here.

target_sources(${CMAKE_PROJECT_NAME} PRIVATE src/plugin-main.cpp src/nameplate-source.cpp src/save-server.cpp src/modal.cpp src/nameplate.h)

set_target_properties_plugin(${CMAKE_PROJECT_NAME} PROPERTIES OUTPUT_NAME ${_name})

# Ship the web build (dock + renderer) inside the plugin's data folder: data/web/*.
install(
  DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}/../web/"
  DESTINATION "${CMAKE_PROJECT_NAME}/data/web"
  USE_SOURCE_PERMISSIONS
)
install(
  FILES "${CMAKE_CURRENT_SOURCE_DIR}/../LICENSE"
  DESTINATION "${CMAKE_PROJECT_NAME}/data"
  OPTIONAL
)
