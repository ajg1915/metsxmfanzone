package com.metsxmfanzone.app;

import android.Manifest;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import androidx.mediarouter.app.MediaRouteChooserDialog;
import androidx.mediarouter.media.MediaRouteSelector;
import androidx.mediarouter.media.MediaRouter;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.cast.MediaInfo;
import com.google.android.gms.cast.MediaLoadRequestData;
import com.google.android.gms.cast.MediaMetadata;
import com.google.android.gms.cast.framework.CastContext;
import com.google.android.gms.cast.framework.CastSession;

/**
 * Chromecast from the installed app: NativeCast.cast({ url, title }) opens the TV picker and plays the stream.
 *
 * Finding TVs: Android 13 and later only let an app see devices on the Wi-Fi once "Nearby devices" is
 * allowed, so we ask for it first. The app also keeps looking for TVs while it is open (startScan), so the
 * picker already has them listed when it opens instead of showing an empty list.
 */
@CapacitorPlugin(
    name = "NativeCast",
    permissions = {
        @Permission(alias = "nearby", strings = { Manifest.permission.NEARBY_WIFI_DEVICES })
    }
)
public class NativeCastPlugin extends Plugin {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaRouter router;
    private MediaRouteSelector selector;
    private final MediaRouter.Callback scanCallback = new MediaRouter.Callback() {};

    @Override
    public void load() {
        getActivity().runOnUiThread(() -> {
            try {
                // Start the Cast framework as soon as the app opens.
                CastContext ctx = CastContext.getSharedInstance(getContext());
                selector = ctx.getMergedSelector();
                router = MediaRouter.getInstance(getContext());
                startScan();
            } catch (Exception ignored) {
            }
        });
    }

    private void startScan() {
        if (router == null || selector == null) return;
        try {
            router.addCallback(selector, scanCallback, MediaRouter.CALLBACK_FLAG_REQUEST_DISCOVERY);
        } catch (Exception ignored) {
        }
    }

    private void stopScan() {
        if (router == null) return;
        try {
            router.removeCallback(scanCallback);
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        startScan();
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        // Keep looking only while the app is on screen (saves battery).
        stopScan();
    }

    private void loadInto(CastSession s, String url, String title) {
        try {
            MediaMetadata md = new MediaMetadata(MediaMetadata.MEDIA_TYPE_GENERIC);
            md.putString(MediaMetadata.KEY_TITLE, title);
            MediaInfo info = new MediaInfo.Builder(url)
                    .setStreamType(MediaInfo.STREAM_TYPE_LIVE)
                    .setContentType("application/x-mpegURL")
                    .setMetadata(md)
                    .build();
            if (s.getRemoteMediaClient() != null) {
                s.getRemoteMediaClient().load(new MediaLoadRequestData.Builder().setMediaInfo(info).setAutoplay(true).build());
            }
        } catch (Exception ignored) {
        }
    }

    private boolean needsNearby() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getPermissionState("nearby") != PermissionState.GRANTED;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = new JSObject();
        try {
            CastContext ctx = CastContext.getSharedInstance(getContext());
            CastSession s = ctx.getSessionManager().getCurrentCastSession();
            o.put("available", true);
            o.put("connected", s != null && s.isConnected());
        } catch (Exception e) {
            o.put("available", false);
            o.put("connected", false);
        }
        call.resolve(o);
    }

    @PluginMethod
    public void cast(PluginCall call) {
        if (needsNearby()) {
            // Android asks to allow "Nearby devices" the first time.
            requestPermissionForAlias("nearby", call, "afterNearby");
            return;
        }
        openPicker(call);
    }

    @PermissionCallback
    private void afterNearby(PluginCall call) {
        // Open the picker either way; if they said no, Android may hide the TVs.
        openPicker(call);
    }

    private void openPicker(PluginCall call) {
        final String url = call.getString("url", "");
        final String title = call.getString("title", "Live Stream");
        getActivity().runOnUiThread(() -> {
            try {
                CastContext ctx = CastContext.getSharedInstance(getContext());
                if (selector == null) selector = ctx.getMergedSelector();
                if (router == null) router = MediaRouter.getInstance(getContext());
                startScan();
                CastSession s = ctx.getSessionManager().getCurrentCastSession();
                if (s != null && s.isConnected()) {
                    loadInto(s, url, title);
                    call.resolve();
                    return;
                }
                MediaRouteChooserDialog d = new MediaRouteChooserDialog(getActivity());
                d.setRouteSelector(selector);
                d.show();
                // Wait for the viewer to pick a TV, then start the stream on it.
                final long until = System.currentTimeMillis() + 90000;
                handler.post(new Runnable() {
                    @Override public void run() {
                        try {
                            CastSession cs = ctx.getSessionManager().getCurrentCastSession();
                            if (cs != null && cs.isConnected()) { loadInto(cs, url, title); return; }
                        } catch (Exception ignored) {}
                        if (System.currentTimeMillis() < until) handler.postDelayed(this, 1000);
                    }
                });
                call.resolve();
            } catch (Exception e) {
                call.reject("Cast is not available: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            CastContext.getSharedInstance(getContext()).getSessionManager().endCurrentSession(true);
        } catch (Exception ignored) {
        }
        call.resolve();
    }
}
