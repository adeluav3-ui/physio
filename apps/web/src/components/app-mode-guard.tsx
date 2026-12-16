"use client";

import { useEffect } from "react";
import { isInstalledApp } from "@/lib/app-mode";

// Placed on the landing page. Renders nothing visible. If the page is opened inside
// the installed app (for example by a phone that kept an older start address, or
// through a link to "/"), it sends the person to the app's start instead.

// Runs before the page is painted on a full page load, so the landing page doesn't flash.
const EARLY = `try{if(matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true){document.documentElement.style.visibility='hidden';location.replace('/launch?skip=1')}}catch(e){}`;

export function AppModeGuard() {
    // Covers navigation inside the app, where the early script does not run.
    useEffect(() => {
        if (isInstalledApp()) window.location.replace("/launch?skip=1");
    }, []);
    return <script dangerouslySetInnerHTML={{ __html: EARLY }} />;
}
