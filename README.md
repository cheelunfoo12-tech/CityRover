# CityRover PWA

This folder is a standalone copy of the CityRover web app, configured for installation as a Progressive Web App.
The layout reflows for narrow phone screens; scroll the page to reach all navigation, commute, discovery and weather content.

## Test on this computer

1. Run `..\launch.ps1` from the project root.
2. Open `http://127.0.0.1:8765/PWA/index.html`.
3. In Chrome or Edge, use the browser's install option to add CityRover.

The local server is bound to this computer only. To install on an Android phone, deploy the contents of this folder to an HTTPS web host, open that HTTPS address in Chrome, then choose **Install app** or **Add to Home screen**.

The service worker caches the local app shell. Map tiles, CDN libraries, weather, routing and online place data still need an internet connection; the PWA is not a fully offline map.

This folder contains a copy of the app sources. Copy updated files from the project root into this folder when the main app changes.
