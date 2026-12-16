package com.hongguoyuan.defense3d;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.taptap.sdk.achievement.TapAchievementCallback;
import com.taptap.sdk.achievement.TapTapAchievement;
import com.taptap.sdk.achievement.TapTapAchievementResult;
import com.taptap.sdk.achievement.options.TapTapAchievementOptions;
import com.taptap.sdk.compliance.TapTapCompliance;
import com.taptap.sdk.compliance.TapTapComplianceCallback;
import com.taptap.sdk.compliance.constants.ComplianceMessage;
import com.taptap.sdk.compliance.option.TapTapComplianceOptions;
import com.taptap.sdk.core.TapTapRegion;
import com.taptap.sdk.core.TapTapSdk;
import com.taptap.sdk.core.TapTapSdkOptions;
import com.taptap.sdk.initializer.api.TapInitCallback;
import com.taptap.sdk.initializer.api.TapInitErrorCode;
import com.taptap.sdk.kit.internal.callback.TapTapCallback;
import com.taptap.sdk.kit.internal.exception.TapTapException;
import com.taptap.sdk.login.Scopes;
import com.taptap.sdk.login.TapTapAccount;
import com.taptap.sdk.login.TapTapLogin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Full-screen Android wrapper for the Three.js / WebGL game.
 *
 * Assets are served from the APK through a private https origin so ES modules,
 * WebGL and localStorage all behave exactly as they do in a normal browser.
 * The WebView fills the whole display; the page uses safe-area insets for the
 * HUD, so there is no letterboxing on wide phones or displays with cutouts.
 *
 * Optional TapTap login + achievement sync is exposed to the page through the
 * TapTapBridge JavaScript interface. The game stays fully playable offline;
 * reports are queued locally until the player signs in.
 */
public class MainActivity extends Activity {
    private static final String APP_HOST = "appassets.local";
    private static final String START_URL = "https://appassets.local/index.html?android=1";
    private static final int NAVY = Color.rgb(8, 30, 48);

    private static final String TAG = "HongguoyuanTap";
    private static final String TAP_PREFS = "hongguoyuan_tap";
    private static final String KEY_QUEUE = "outbox";
    private static final String KEY_CONSENT = "consent";

    private WebView webView;

    private SharedPreferences tapPrefs;
    private final ArrayDeque<TapReport> tapQueue = new ArrayDeque<>();
    private TapReport tapInFlight;
    private boolean tapAchievementCallbackRegistered;
    private boolean tapComplianceCallbackRegistered;
    private boolean tapInitCallbackRegistered;
    private volatile boolean tapConfigured;
    private volatile boolean tapConsent;
    private volatile boolean tapInitializing;
    private volatile boolean tapInitialized;
    private volatile boolean tapLoggedIn;
    private volatile boolean tapLoginPending;
    private volatile int tapPendingCount;
    private volatile boolean tapCompliancePassed;
    private volatile boolean tapComplianceInFlight;
    private volatile int tapRemainingSeconds;
    private volatile String tapComplianceMessage = "";
    private volatile String tapOpenId = "";
    private volatile String tapName = "";
    private volatile String tapInitError = "";

    private static final class TapReport {
        final String tapId;
        final boolean unlock;
        int steps;
        int attempts;

        TapReport(String tapId, boolean unlock, int steps) {
            this.tapId = tapId;
            this.unlock = unlock;
            this.steps = steps;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        tapPrefs = getSharedPreferences(TAP_PREFS, MODE_PRIVATE);
        tapConsent = tapPrefs.getBoolean(KEY_CONSENT, false);
        tapConfigured = BuildConfig.TAPTAP_CLIENT_ID.length() > 0
                && BuildConfig.TAPTAP_CLIENT_TOKEN.length() > 0;
        loadTapQueue();

        webView = new WebView(this);
        webView.setBackgroundColor(NAVY);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setLongClickable(false);
        webView.setHapticFeedbackEnabled(false);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setFitsSystemWindows(false);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        webView.addJavascriptInterface(new TapJsBridge(), "TapTapBridge");
        webView.clearCache(true);
        webView.setWebViewClient(new AssetClient());
        setContentView(webView);
        hideSystemBars();
        webView.loadUrl(START_URL);

        if (tapConsent && tapConfigured) {
            ensureTapInitialized();
        }
    }

    // ---------------------------------------------------------------- TapTap
    // Achievements are optional. Reports are persisted in a small outbox and
    // drained one at a time after init + login; a failed network call keeps the
    // event queued for the next attempt.

    private void ensureTapInitialized() {
        if (!tapConfigured) {
            tapInitError = "未配置 TapTap Client Token";
            notifyTapStatus();
            return;
        }
        if (tapInitialized || tapInitializing) return;
        tapInitializing = true;
        tapInitError = "";
        if (!tapInitCallbackRegistered) {
            TapTapSdk.addInitCallback(tapInitCallback);
            tapInitCallbackRegistered = true;
        }
        TapTapSdkOptions options = new TapTapSdkOptions(
                BuildConfig.TAPTAP_CLIENT_ID,
                BuildConfig.TAPTAP_CLIENT_TOKEN,
                TapTapRegion.CN
        );
        options.setEnableLog(false);
        options.setScreenOrientation(1);
        TapTapAchievementOptions achievementOptions = new TapTapAchievementOptions(false);
        // showSwitchAccount=false, useAgeRange=false: silent TapTap real-name
        // authorization when the account is already verified.
        TapTapComplianceOptions complianceOptions = new TapTapComplianceOptions(false, false);
        TapTapSdk.init(getApplicationContext(), options, complianceOptions, achievementOptions);
        notifyTapStatus();
    }

    private final TapInitCallback tapInitCallback = new TapInitCallback() {
        @Override
        public void onInitSuccess() {
            runOnUiThread(() -> handleInitSuccess());
        }

        @Override
        public void onInitFail(int errorCode, String errorMsg) {
            runOnUiThread(() -> handleInitFailure(errorCode));
        }
    };

    private void handleInitSuccess() {
            tapInitializing = false;
            tapInitialized = true;
            tapInitError = "";
            if (!tapAchievementCallbackRegistered) {
                TapTapAchievement.registerCallback(tapAchievementCallback);
                tapAchievementCallbackRegistered = true;
            }
            if (!tapComplianceCallbackRegistered) {
                TapTapCompliance.registerComplianceCallback(tapComplianceCallback);
                tapComplianceCallbackRegistered = true;
            }
            refreshTapAccount();
            Log.i(TAG, "TapTap init success, pending=" + tapQueue.size());
            notifyTapStatus();
            drainTapQueue();
            if (tapLoginPending) {
                tapLoginPending = false;
                startTapLogin();
            } else if (tapLoggedIn) {
                startComplianceInternal();
            }
    }

    private void handleInitFailure(int errorCode) {
            tapInitializing = false;
            tapInitialized = false;
            tapLoginPending = false;
            if (errorCode == TapInitErrorCode.CONFIG_ERROR) {
                tapInitError = "TapTap 配置不匹配，请检查包名与签名";
            } else if (errorCode == TapInitErrorCode.PARAM_ERROR) {
                tapInitError = "TapTap 配置不完整";
            } else if (errorCode == TapInitErrorCode.NETWORK_ERROR) {
                tapInitError = "网络不可用，成就将在联网后重试";
            } else {
                tapInitError = "TapTap 初始化失败";
            }
            Log.w(TAG, "TapTap init failed: " + errorCode);
            notifyTapEvent("init", false, tapInitError);
    }

    private final TapTapComplianceCallback tapComplianceCallback = new TapTapComplianceCallback() {
        @Override
        public void onComplianceResult(int code, Map<String, ?> extra) {
            runOnUiThread(() -> handleComplianceResult(code));
        }
    };

    private void startComplianceInternal() {
        if (!tapInitialized || !tapLoggedIn || tapOpenId.isEmpty()) {
            tapComplianceMessage = "请先登录 TapTap";
            notifyTapStatus();
            return;
        }
        if (tapCompliancePassed || tapComplianceInFlight) {
            notifyTapStatus();
            return;
        }
        tapComplianceInFlight = true;
        tapComplianceMessage = "";
        notifyTapStatus();
        try {
            TapTapCompliance.startup(this, tapOpenId);
        } catch (Throwable error) {
            tapComplianceInFlight = false;
            tapComplianceMessage = "实名认证暂不可用，请稍后重试";
            Log.w(TAG, "TapTap compliance startup failed");
            notifyTapEvent("compliance", false, tapComplianceMessage);
        }
    }

    private void handleComplianceResult(int code) {
        tapComplianceInFlight = false;
        boolean passed = false;
        switch (code) {
            case ComplianceMessage.LOGIN_SUCCESS:
                passed = true;
                tapComplianceMessage = "";
                try {
                    tapRemainingSeconds = TapTapCompliance.getRemainingTime();
                } catch (Throwable error) {
                    tapRemainingSeconds = 0;
                }
                break;
            case ComplianceMessage.EXITED:
                tapComplianceMessage = "实名认证已退出，请重新认证";
                break;
            case ComplianceMessage.SWITCH_ACCOUNT:
                tapLoggedIn = false;
                tapOpenId = "";
                tapName = "";
                tapComplianceMessage = "已切换账号，请重新登录并认证";
                try {
                    TapTapLogin.logout();
                } catch (Throwable error) {
                    // The compliance SDK already handled the switch.
                }
                break;
            case ComplianceMessage.PERIOD_RESTRICT:
                tapComplianceMessage = "当前时段不可游玩";
                break;
            case ComplianceMessage.DURATION_LIMIT:
                tapComplianceMessage = "今日可玩时长已用完";
                break;
            case ComplianceMessage.AGE_LIMIT:
                tapComplianceMessage = "当前年龄不符合本作游玩要求";
                break;
            case ComplianceMessage.INVALID_CLIENT_OR_NETWORK_ERROR:
                tapComplianceMessage = "合规认证服务未开通或网络异常，请稍后重试";
                break;
            case ComplianceMessage.REAL_NAME_STOP:
                tapComplianceMessage = "实名认证未完成，请重试";
                break;
            case ComplianceMessage.TOKEN_EXPIRED:
                tapComplianceMessage = "登录状态已过期，请重新登录";
                tapLoggedIn = false;
                break;
            default:
                tapComplianceMessage = "实名认证未通过，请重试";
                break;
        }
        tapCompliancePassed = passed;
        Log.i(TAG, "TapTap compliance result: " + code + ", passed=" + passed);
        notifyTapEvent("compliance", passed, tapComplianceMessage);
        notifyTapStatus();
    }

    private final TapAchievementCallback tapAchievementCallback = new TapAchievementCallback() {
        @Override
        public void onAchievementSuccess(int code, TapTapAchievementResult result) {
            runOnUiThread(() -> {
                tapInFlight = null;
                if (!tapQueue.isEmpty()) tapQueue.pollFirst();
                persistTapQueue();
                notifyTapEvent("achievement", true, "");
                drainTapQueue();
            });
        }

        @Override
        public void onAchievementFailure(String achievementId, int errorCode, String errorMessage) {
            runOnUiThread(() -> handleAchievementFailure(errorCode));
        }
    };

    private void handleAchievementFailure(int errorCode) {
            tapInFlight = null;
            TapReport head = tapQueue.peekFirst();
            if (errorCode == 80002 || errorCode == 80010) {
                tapLoggedIn = false;
                tapOpenId = "";
                tapName = "";
                tapLoginPending = false;
                notifyTapEvent("achievement", false, errorCode == 80002 ? "登录后继续同步成就" : "登录已失效，请重新登录");
                notifyTapStatus();
                return;
            }
            if (errorCode == 80000) {
                tapInitialized = false;
                tapInitializing = false;
                tapInitError = "成就服务未初始化，正在重试";
                notifyTapEvent("achievement", false, tapInitError);
                ensureTapInitialized();
                return;
            }
            boolean transientError = errorCode == 80020 || errorCode == 80030 || errorCode == 80100;
            if (head != null) {
                head.attempts += 1;
                if (transientError && head.attempts < 3) {
                    persistTapQueue();
                    notifyTapEvent("achievement", false, "网络不稳定，成就稍后重试");
                    return;
                }
                tapQueue.pollFirst();
                persistTapQueue();
            }
            Log.w(TAG, "TapTap achievement failed: " + errorCode);
            notifyTapEvent("achievement", false, "成就不存在或上报失败");
            drainTapQueue();
    }

    private void startTapLogin() {
        if (!tapInitialized || tapLoggedIn || tapLoginPending) {
            notifyTapStatus();
            return;
        }
        tapLoginPending = true;
        notifyTapStatus();
        String[] scopes = new String[]{Scopes.SCOPE_PUBLIC_PROFILE};
        TapTapLogin.loginWithScopes(this, scopes, new TapTapCallback<TapTapAccount>() {
            @Override
            public void onSuccess(TapTapAccount account) {
                runOnUiThread(() -> {
                tapLoginPending = false;
                if (account != null) {
                    tapLoggedIn = true;
                    tapOpenId = account.getOpenId() == null ? "" : account.getOpenId();
                    tapName = account.getName() == null ? "" : account.getName();
                }
                Log.i(TAG, "TapTap login success, pending=" + tapQueue.size());
                notifyTapStatus();
                drainTapQueue();
                if (tapLoggedIn) startComplianceInternal();
                });
            }

            @Override
            public void onCancel() {
                runOnUiThread(() -> {
                    tapLoginPending = false;
                    notifyTapEvent("login", false, "已取消 TapTap 登录");
                });
            }

            @Override
            public void onFail(TapTapException exception) {
                runOnUiThread(() -> {
                    tapLoginPending = false;
                    String message = exception == null || exception.getMessage() == null
                            ? "TapTap 登录失败"
                            : exception.getMessage();
                    notifyTapEvent("login", false, message);
                    Log.w(TAG, "TapTap login failed");
                });
            }
        });
    }

    private void refreshTapAccount() {
        try {
            TapTapAccount account = TapTapLogin.getCurrentTapAccount();
            if (account != null) {
                tapLoggedIn = true;
                tapOpenId = account.getOpenId() == null ? "" : account.getOpenId();
                tapName = account.getName() == null ? "" : account.getName();
            } else {
                tapLoggedIn = false;
                tapOpenId = "";
                tapName = "";
            }
        } catch (Throwable error) {
            tapLoggedIn = false;
            tapOpenId = "";
            tapName = "";
        }
    }

    private void enqueueTapReport(TapReport report) {
        if (report.unlock) {
            for (TapReport queued : new ArrayList<>(tapQueue)) {
                if (queued == tapInFlight) continue;
                if (queued.tapId.equals(report.tapId) && queued.unlock) return;
            }
            tapQueue.removeIf(queued -> queued != tapInFlight
                    && queued.tapId.equals(report.tapId) && !queued.unlock);
            tapQueue.addLast(report);
        } else {
            for (TapReport queued : new ArrayList<>(tapQueue)) {
                if (queued == tapInFlight) continue;
                if (queued.tapId.equals(report.tapId) && queued.unlock) return;
            }
            for (TapReport queued : tapQueue) {
                if (queued == tapInFlight) continue;
                if (queued.tapId.equals(report.tapId) && !queued.unlock) {
                    queued.steps += report.steps;
                    persistTapQueue();
                    drainTapQueue();
                    return;
                }
            }
            tapQueue.addLast(report);
        }
        persistTapQueue();
        drainTapQueue();
    }

    private void drainTapQueue() {
        if (!tapInitialized || !tapLoggedIn || tapInFlight != null || tapQueue.isEmpty()) {
            notifyTapStatus();
            return;
        }
        TapReport head = tapQueue.peekFirst();
        if (head == null) return;
        tapInFlight = head;
        notifyTapStatus();
        try {
            if (head.unlock) {
                TapTapAchievement.unlock(head.tapId);
            } else {
                TapTapAchievement.increment(head.tapId, head.steps);
            }
        } catch (Throwable error) {
            tapInFlight = null;
            head.attempts += 1;
            if (head.attempts < 3) {
                persistTapQueue();
                Log.w(TAG, "TapTap report threw, will retry");
            } else {
                tapQueue.pollFirst();
                persistTapQueue();
                Log.w(TAG, "TapTap report threw too often, dropping");
            }
            notifyTapEvent("achievement", false, "成就同步暂不可用");
        }
    }

    private void loadTapQueue() {
        tapQueue.clear();
        tapInFlight = null;
        String raw = tapPrefs.getString(KEY_QUEUE, "");
        if (raw != null && !raw.isEmpty()) {
            try {
                JSONArray array = new JSONArray(raw);
                for (int index = 0; index < array.length(); index++) {
                    JSONObject item = array.optJSONObject(index);
                    if (item == null) continue;
                    String tapId = item.optString("id", "");
                    if (tapId.isEmpty()) continue;
                    // v21.7.0 briefly queued numeric platform IDs. TapSDK expects
                    // the developer-defined display_id, so discard those old entries.
                    if (tapId.matches("[0-9]+")) continue;
                    if (!tapId.matches("[A-Za-z0-9_-]{1,40}")) continue;
                    TapReport report = new TapReport(
                            tapId,
                            item.optBoolean("unlock", false),
                            Math.max(1, item.optInt("steps", 1))
                    );
                    report.attempts = Math.max(0, item.optInt("attempts", 0));
                    tapQueue.addLast(report);
                }
            } catch (Exception error) {
                Log.w(TAG, "Discarding malformed achievement outbox");
            }
        }
        tapPendingCount = tapQueue.size();
        persistTapQueue();
    }

    private void persistTapQueue() {
        JSONArray array = new JSONArray();
        for (TapReport report : tapQueue) {
            try {
                JSONObject item = new JSONObject();
                item.put("id", report.tapId);
                item.put("unlock", report.unlock);
                item.put("steps", report.steps);
                item.put("attempts", report.attempts);
                array.put(item);
            } catch (Exception error) {
                // Skip malformed entries; the queue is best-effort.
            }
        }
        tapPrefs.edit().putString(KEY_QUEUE, array.toString()).apply();
        tapPendingCount = tapQueue.size();
    }

    private JSONObject tapStatusObject() {
        JSONObject status = new JSONObject();
        try {
            status.put("available", true);
            status.put("configured", tapConfigured);
            status.put("consent", tapConsent);
            status.put("initialized", tapInitialized);
            status.put("loggingIn", tapLoginPending);
            status.put("loggedIn", tapLoggedIn);
            status.put("openId", tapOpenId);
            status.put("name", tapName);
            status.put("pending", tapPendingCount);
            status.put("complianceRequired", tapConfigured);
            status.put("compliancePassed", tapCompliancePassed);
            status.put("complianceInFlight", tapComplianceInFlight);
            status.put("complianceMessage", tapComplianceMessage);
            status.put("remainingSeconds", tapRemainingSeconds);
            status.put("initError", tapInitError);
        } catch (Exception error) {
            // Status degrades to the defaults already present in the object.
        }
        return status;
    }

    private String tapStatusJson() {
        return tapStatusObject().toString();
    }

    private void notifyTapStatus() {
        JSONObject event = tapStatusObject();
        try {
            event.put("type", "status");
        } catch (Exception error) {
            return;
        }
        emitTapEvent(event);
    }

    private void notifyTapEvent(String type, boolean ok, String message) {
        JSONObject event = tapStatusObject();
        try {
            event.put("type", type);
            event.put("ok", ok);
            event.put("message", message == null ? "" : message);
        } catch (Exception error) {
            return;
        }
        emitTapEvent(event);
    }

    private void emitTapEvent(JSONObject event) {
        final String payload = event.toString();
        runOnUiThread(() -> {
            if (webView == null) return;
            String javascript = "window.__TD_TAP__&&window.__TD_TAP__.onEvent("
                    + JSONObject.quote(payload) + ");";
            webView.evaluateJavascript(javascript, null);
        });
    }

    private final class TapJsBridge {
        @JavascriptInterface
        public String getStatus() {
            return tapStatusJson();
        }

        @JavascriptInterface
        public void login() {
            runOnUiThread(() -> {
                tapConsent = true;
                tapPrefs.edit().putBoolean(KEY_CONSENT, true).apply();
                if (!tapConfigured) {
                    tapInitError = "未配置 TapTap Client Token";
                    notifyTapStatus();
                    return;
                }
                ensureTapInitialized();
                if (tapInitialized) startTapLogin();
                else tapLoginPending = true;
            });
        }

        @JavascriptInterface
        public void logout() {
            runOnUiThread(() -> {
                try {
                    TapTapLogin.logout();
                } catch (Throwable error) {
                    // Logout is best-effort.
                }
                tapLoggedIn = false;
                tapOpenId = "";
                tapName = "";
                tapCompliancePassed = false;
                tapComplianceInFlight = false;
                tapComplianceMessage = "";
                tapRemainingSeconds = 0;
                try {
                    TapTapCompliance.exit();
                } catch (Throwable error) {
                    // Compliance logout is best-effort.
                }
                notifyTapStatus();
            });
        }

        @JavascriptInterface
        public void startCompliance() {
            runOnUiThread(() -> startComplianceInternal());
        }

        @JavascriptInterface
        public void showAchievements() {
            runOnUiThread(() -> {
                ensureTapInitialized();
                if (!tapInitialized || !tapLoggedIn) {
                    notifyTapEvent("achievementPage", false, tapLoggedIn ? "成就服务尚未就绪" : "请先登录 TapTap");
                    return;
                }
                TapTapAchievement.showAchievements();
            });
        }

        @JavascriptInterface
        public void report(String tapId, boolean unlock, int steps) {
            if (!tapConfigured || tapId == null || !tapId.matches("[A-Za-z0-9_-]{1,40}")) return;
            final int safeSteps = Math.max(1, Math.min(1000000, steps));
            final boolean safeUnlock = unlock;
            final String safeTapId = tapId;
            runOnUiThread(() -> {
                enqueueTapReport(new TapReport(safeTapId, safeUnlock, safeSteps));
            });
        }

        @JavascriptInterface
        public void flush() {
            runOnUiThread(() -> {
                if (tapInitialized && tapLoggedIn) drainTapQueue();
                else notifyTapStatus();
            });
        }

        @JavascriptInterface
        public void acceptPrivacy() {
            runOnUiThread(() -> {
                tapConsent = true;
                tapPrefs.edit().putBoolean(KEY_CONSENT, true).apply();
                notifyTapStatus();
            });
        }
    }

    private final class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || !APP_HOST.equals(uri.getHost())) {
                return null;
            }
            String path = uri.getPath();
            if (path == null || path.length() == 0 || "/".equals(path)) {
                path = "/index.html";
            }
            if (path.contains("..")) {
                return notFound();
            }
            try {
                InputStream stream = getAssets().open("game" + path);
                HashMap<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store, no-cache, must-revalidate");
                headers.put("Pragma", "no-cache");
                return new WebResourceResponse(mimeType(path), charsetFor(path), 200, "OK", headers, stream);
            } catch (IOException error) {
                return notFound();
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            return uri == null || !APP_HOST.equals(uri.getHost());
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse(
                "text/plain",
                "UTF-8",
                404,
                "Not Found",
                new HashMap<String, String>(),
                new ByteArrayInputStream("Not found".getBytes(StandardCharsets.UTF_8))
        );
    }

    private static String charsetFor(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html") || lower.endsWith(".js") || lower.endsWith(".css")
                || lower.endsWith(".json") || lower.endsWith(".svg") || lower.endsWith(".txt")) {
            return "UTF-8";
        }
        return null;
    }

    private static String mimeType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".ogg")) return "audio/ogg";
        if (lower.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            Api30Fullscreen.hide(getWindow());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            );
        }
    }

    /** Kept in its own class so API 24 devices never load API 30 types. */
    private static final class Api30Fullscreen {
        static void hide(Window window) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.resumeTimers();
            webView.onResume();
            webView.evaluateJavascript("window.__TD_APP_RESUME__ && window.__TD_APP_RESUME__()", null);
        }
        if (tapConsent && tapConfigured && !tapInitialized && !tapInitializing) {
            ensureTapInitialized();
        } else if (tapInitialized && tapLoggedIn) {
            runOnUiThread(this::drainTapQueue);
        }
        if (tapConfigured) notifyTapStatus();
        hideSystemBars();
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.evaluateJavascript(
                    "window.__TD_APP_SUSPEND__ && window.__TD_APP_SUSPEND__(); window.dispatchEvent(new Event('blur'));",
                    null
            );
            webView.onPause();
            webView.pauseTimers();
        }
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView == null) {
            finish();
            return;
        }
        // Let the game close an open panel or pause first; only exit when the
        // page says it did not handle the back press.
        webView.evaluateJavascript(
                "window.__TD_BACK__ ? window.__TD_BACK__() : false",
                value -> {
                    if (!"true".equals(value)) {
                        finish();
                    }
                }
        );
    }

    @Override
    protected void onDestroy() {
        if (tapAchievementCallbackRegistered) {
            try {
                TapTapAchievement.unregisterCallback(tapAchievementCallback);
            } catch (Throwable error) {
                // The SDK may already be shutting down.
            }
            tapAchievementCallbackRegistered = false;
        }
        if (tapComplianceCallbackRegistered) {
            try {
                TapTapCompliance.unregisterComplianceCallback(tapComplianceCallback);
            } catch (Throwable error) {
                // The SDK may already be shutting down.
            }
            tapComplianceCallbackRegistered = false;
        }
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
