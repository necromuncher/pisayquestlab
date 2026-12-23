import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.gradle.api.tasks.Exec
import org.gradle.api.tasks.Sync

plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeCompiler)
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_11
    }
}
dependencies {
    implementation(project(":shared"))
    implementation(project(":capacitor-android"))
    implementation(libs.play.billing)
    implementation(libs.play.services.ads)
    implementation(libs.androidx.appcompat)

    implementation(libs.androidx.activity.compose)

    implementation(libs.compose.uiToolingPreview)
    debugImplementation(libs.compose.uiTooling)
}

android {
    namespace = "com.ealegro.pisayquestlab"
    compileSdk {
        version = release(libs.versions.android.compileSdk.get().toInt()) {
            minorApiLevel = libs.versions.android.compileSdkMinor.get().toInt()
        }

        val buildAngularWeb = tasks.register<Exec>("buildAngularWeb") {
            val projectRoot = rootProject.projectDir
            workingDir = projectRoot
            if (org.gradle.internal.os.OperatingSystem.current().isWindows) {
                commandLine("cmd", "/c", "npm run build")
            } else {
                commandLine("sh", "-c", "npm run build")
            }
            inputs.files(fileTree("$projectRoot/src"), fileTree("$projectRoot/public"))
            inputs.files(
                "$projectRoot/angular.json",
                "$projectRoot/package.json",
                "$projectRoot/package-lock.json",
                "$projectRoot/tsconfig.json",
                "$projectRoot/tsconfig.app.json"
            )
            outputs.dir("$projectRoot/dist")
        }

        val copyAngularWeb = tasks.register<Sync>("copyAngularWeb") {
            dependsOn(buildAngularWeb)
            from("${rootProject.projectDir}/dist/browser")
            into(layout.projectDirectory.dir("src/main/assets/public"))
        }

        tasks.named("preBuild").configure {
            dependsOn(copyAngularWeb)
        }
    }

    defaultConfig {
        applicationId = "com.ealegro.pisayquestlab"
        minSdk = libs.versions.android.minSdk.get().toInt()
        targetSdk = libs.versions.android.targetSdk.get().toInt()
        versionCode = 1
        versionName = "1.0.0"
    }
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    buildFeatures {
        compose = true
    }
}
