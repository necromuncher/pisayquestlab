package com.ealegro.pisayquestlab.nativebridge

import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.ConsumeParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "PlayBilling")
class PlayBillingPlugin : Plugin(), PurchasesUpdatedListener {
    private lateinit var billingClient: BillingClient
    private val productDetailsById = mutableMapOf<String, ProductDetails>()

    override fun load() {
        billingClient = BillingClient.newBuilder(context)
            .setListener(this)
            .enablePendingPurchases(
                com.android.billingclient.api.PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .build()
            )
            .enableAutoServiceReconnection()
            .build()

        billingClient.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                notifyListeners(
                    "billingReady",
                    JSObject().put("ready", result.responseCode == BillingClient.BillingResponseCode.OK)
                )
            }

            override fun onBillingServiceDisconnected() {
                notifyListeners("billingDisconnected", JSObject())
            }
        })
    }

    @PluginMethod
    fun queryProducts(call: PluginCall) {
        if (!requireReady(call)) return

        val productIds = call.getArray("productIds")?.toList<String>()?.distinct().orEmpty()
        if (productIds.isEmpty() || productIds.any { it !in ALLOWED_PRODUCTS }) {
            call.reject("Provide one or more recognized Play product IDs.")
            return
        }

        val products = productIds.map { id ->
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(id)
                .setProductType(BillingClient.ProductType.INAPP)
                .build()
        }
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(products)
            .build()

        billingClient.queryProductDetailsAsync(params) { result, details ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                call.reject("Unable to load Play product details: ${result.debugMessage}")
                return@queryProductDetailsAsync
            }

            details.productDetailsList.forEach { productDetailsById[it.productId] = it }
            val response = JSArray()
            details.productDetailsList.forEach { detail ->
                val offer = detail.oneTimePurchaseOfferDetailsList?.firstOrNull()
                response.put(
                    JSObject()
                        .put("productId", detail.productId)
                        .put("title", detail.title)
                        .put("description", detail.description)
                        .put("formattedPrice", offer?.formattedPrice)
                )
            }
            call.resolve(JSObject().put("products", response))
        }
    }

    @PluginMethod
    fun launchPurchase(call: PluginCall) {
        if (!requireReady(call)) return

        val productId = call.getString("productId")
        if (productId.isNullOrBlank() || productId !in ALLOWED_PRODUCTS) {
            call.reject("Provide a recognized Play product ID.")
            return
        }

        val cachedDetails = productDetailsById[productId]
        if (cachedDetails != null) {
            startBillingFlow(call, cachedDetails)
            return
        }

        val queryParam = QueryProductDetailsParams.newBuilder()
            .setProductList(
                listOf(
                    QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(productId)
                        .setProductType(BillingClient.ProductType.INAPP)
                        .build()
                )
            )
            .build()

        billingClient.queryProductDetailsAsync(queryParam) { result, detailsList ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK || detailsList.productDetailsList.isEmpty()) {
                call.reject("Unable to retrieve Google Play product details for $productId: ${result.debugMessage}")
                return@queryProductDetailsAsync
            }
            val details = detailsList.productDetailsList.first()
            productDetailsById[productId] = details
            startBillingFlow(call, details)
        }
    }

    private fun startBillingFlow(call: PluginCall, details: ProductDetails) {
        val params = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(
                listOf(
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(details)
                        .build()
                )
            )
            .build()
        val result = billingClient.launchBillingFlow(activity, params)
        call.resolve(
            JSObject()
                .put("responseCode", result.responseCode)
                .put("debugMessage", result.debugMessage)
        )
    }

    @PluginMethod
    fun restorePurchases(call: PluginCall) {
        if (!requireReady(call)) return

        billingClient.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.INAPP)
                .build()
        ) { result, purchases ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                call.reject("Unable to restore Play purchases: ${result.debugMessage}")
                return@queryPurchasesAsync
            }
            call.resolve(JSObject().put("purchases", purchases.toJsArray()))
        }
    }

    @PluginMethod
    fun acknowledge(call: PluginCall) {
        if (!requireReady(call)) return
        val token = call.getString("purchaseToken")
        if (token.isNullOrBlank()) {
            call.reject("A purchase token is required.")
            return
        }

        billingClient.acknowledgePurchase(
            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build()
        ) { result ->
            completeBillingCall(call, result)
        }
    }

    @PluginMethod
    fun consume(call: PluginCall) {
        if (!requireReady(call)) return
        val token = call.getString("purchaseToken")
        if (token.isNullOrBlank()) {
            call.reject("A purchase token is required.")
            return
        }

        billingClient.consumeAsync(
            ConsumeParams.newBuilder().setPurchaseToken(token).build()
        ) { result, purchaseToken ->
            if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                call.resolve(JSObject().put("purchaseToken", purchaseToken))
            } else {
                call.reject("Unable to consume Play purchase: ${result.debugMessage}")
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        if (result.responseCode == BillingClient.BillingResponseCode.OK && purchases != null) {
            notifyListeners("purchaseUpdated", JSObject().put("purchases", purchases.toJsArray()))
        } else if (result.responseCode != BillingClient.BillingResponseCode.USER_CANCELED) {
            notifyListeners(
                "purchaseError",
                JSObject().put("responseCode", result.responseCode)
                    .put("message", result.debugMessage)
            )
        }
    }

    private fun requireReady(call: PluginCall): Boolean {
        if (!::billingClient.isInitialized ||
            billingClient.connectionState != BillingClient.ConnectionState.CONNECTED
        ) {
            call.reject("Google Play Billing is not connected.")
            return false
        }
        return true
    }

    private fun completeBillingCall(call: PluginCall, result: BillingResult) {
        if (result.responseCode == BillingClient.BillingResponseCode.OK) {
            call.resolve(JSObject().put("success", true))
        } else {
            call.reject("Play purchase operation failed: ${result.debugMessage}")
        }
    }

    private fun List<Purchase>.toJsArray(): JSArray = JSArray().also { array ->
        forEach { purchase ->
            val products = JSArray()
            purchase.products.forEach(products::put)
            array.put(
                JSObject()
                    .put("products", products)
                    .put("purchaseToken", purchase.purchaseToken)
                    .put("purchaseState", purchase.purchaseState)
                    .put("isAcknowledged", purchase.isAcknowledged)
                    .put("isAutoRenewing", purchase.isAutoRenewing)
            )
        }
    }

    companion object {
        private val ALLOWED_PRODUCTS = setOf(
            "stars_60", "stars_120", "stars_240", "stars_480", "stars_900",
            "stars_50", "stars_150", "pro_ad_free"
        )
    }
}
