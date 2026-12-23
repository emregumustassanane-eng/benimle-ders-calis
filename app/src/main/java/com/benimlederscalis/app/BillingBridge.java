package com.benimlederscalis.app;

import android.app.Activity;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.ConsumeResponseListener;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.ProductDetailsResponseListener;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesResponseListener;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Gem packs sold through Google Play (js/gem_shop.js). The page grants the gems
 * and only then asks for consume(token); an unconsumed purchase is reported again
 * on every start and resume, so nothing paid for is lost.
 */
public final class BillingBridge implements PurchasesUpdatedListener {
    private final Activity activity;
    private final WebView web;
    private final Map<String, ProductDetails> products = new HashMap<>();
    private final List<String> ids = new ArrayList<>();
    private BillingClient client;

    BillingBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    // ---- called from the page -------------------------------------------------
    @JavascriptInterface
    public void start(final String idsJson) {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONArray a = new JSONArray(idsJson);
                    ids.clear();
                    for (int i = 0; i < a.length(); i++) ids.add(a.getString(i));
                } catch (Exception e) { return; }
                if (client != null && client.isReady()) { queryProducts(); refresh(); return; }
                connect();
            }
        });
    }

    @JavascriptInterface
    public void buy(final String id) {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                ProductDetails d = products.get(id);
                if (client == null || d == null) { state("error"); return; }
                BillingFlowParams.ProductDetailsParams.Builder p = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d);
                ProductDetails.OneTimePurchaseOfferDetails offer = d.getOneTimePurchaseOfferDetails();
                if (offer != null && offer.getOfferToken() != null) p.setOfferToken(offer.getOfferToken());
                BillingResult r = client.launchBillingFlow(activity, BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(p.build())).build());
                if (r.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) refresh();
                else if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) state("error");
            }
        });
    }

    @JavascriptInterface
    public void consume(final String token) {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (client == null) return;
                client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build(), new ConsumeResponseListener() {
                    @Override
                    public void onConsumeResponse(BillingResult r, String t) { /* retried on the next resume if it failed */ }
                });
            }
        });
    }

    // ---- called from MainActivity ---------------------------------------------
    /** Reports purchases finished while the app was closed (slow payment methods). */
    void refresh() {
        if (client == null || !client.isReady()) return;
        client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
            new PurchasesResponseListener() {
                @Override
                public void onQueryPurchasesResponse(BillingResult r, List<Purchase> list) {
                    if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) deliver(list, false);
                }
            });
    }

    void close() {
        if (client != null) client.endConnection();
        client = null;
    }

    // ---- internals --------------------------------------------------------------
    private void connect() {
        if (client == null) {
            client = BillingClient.newBuilder(activity)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
        }
        client.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult r) {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { js("window.onGemProducts && window.onGemProducts([])"); return; }
                queryProducts();
                refresh();
            }
            @Override
            public void onBillingServiceDisconnected() { /* the library reconnects by itself */ }
        });
    }

    private void queryProducts() {
        if (client == null) return;
        List<QueryProductDetailsParams.Product> q = new ArrayList<>();
        for (String id : ids) {
            q.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.INAPP).build());
        }
        if (q.isEmpty()) return;
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(q).build(), new ProductDetailsResponseListener() {
            @Override
            public void onProductDetailsResponse(BillingResult r, final QueryProductDetailsResult res) {
                final boolean ok = r.getResponseCode() == BillingClient.BillingResponseCode.OK;
                activity.runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        JSONArray out = new JSONArray();
                        products.clear();
                        if (ok) for (ProductDetails d : res.getProductDetailsList()) {
                            ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                            if (o == null) continue;
                            products.put(d.getProductId(), d);
                            try { out.put(new JSONObject().put("id", d.getProductId()).put("price", o.getFormattedPrice())); } catch (Exception e) { /* skip */ }
                        }
                        js("window.onGemProducts && window.onGemProducts(" + out + ")");
                    }
                });
            }
        });
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> list) {
        int c = r.getResponseCode();
        if (c == BillingClient.BillingResponseCode.OK && list != null) deliver(list, true);
        else if (c == BillingClient.BillingResponseCode.USER_CANCELED) state("cancel");
        else if (c == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) refresh();
        else state("error");
    }

    private void deliver(List<Purchase> list, boolean fresh) {
        for (Purchase p : list) {
            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                for (String id : p.getProducts()) {
                    js("window.onGemPurchase && window.onGemPurchase(" + JSONObject.quote(id) + "," + p.getQuantity() + "," + JSONObject.quote(p.getPurchaseToken()) + ")");
                }
            } else if (fresh && p.getPurchaseState() == Purchase.PurchaseState.PENDING) state("pending");
        }
    }

    private void state(String kind) { js("window.onGemPurchaseState && window.onGemPurchaseState('" + kind + "')"); }

    private void js(final String code) {
        web.post(new Runnable() {
            @Override
            public void run() { web.evaluateJavascript(code, null); }
        });
    }
}
