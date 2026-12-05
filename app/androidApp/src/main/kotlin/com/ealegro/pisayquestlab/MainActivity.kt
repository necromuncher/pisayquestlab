package com.ealegro.pisayquestlab

import android.os.Bundle
import com.ealegro.pisayquestlab.nativebridge.AdMobRewardPlugin
import com.ealegro.pisayquestlab.nativebridge.PlayBillingPlugin
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PlayBillingPlugin::class.java)
        registerPlugin(AdMobRewardPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
