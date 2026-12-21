plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "space.guhya.nesh"
    compileSdk = 36

    defaultConfig {
        applicationId = "space.guhya.nesh"
        minSdk = 29
        targetSdk = 36
        versionCode = 14
        versionName = "Nesh-1.5.0"
    }

    signingConfigs {
        System.getenv("NESH_KEYSTORE")?.let { path ->
            create("release") {
                storeFile = file(path)
                storePassword = System.getenv("NESH_STORE_PASSWORD")
                keyAlias = System.getenv("NESH_KEY_ALIAS")
                keyPassword = System.getenv("NESH_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }

    androidResources {
        noCompress += listOf("webp", "woff2", "png")
    }

    lint {
        abortOnError = false
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_21)
    }
}
