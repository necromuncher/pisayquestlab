package com.ealegro.pisayquestlab

interface Platform {
    val name: String
}

expect fun getPlatform(): Platform
