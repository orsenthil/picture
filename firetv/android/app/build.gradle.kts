import java.util.Properties

plugins {
    id("com.android.application")
}

// Release signing comes from keystore.properties (git-ignored), or from the environment in CI:
// storeFile, storePassword, keyAlias, keyPassword
val keystoreProps = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
fun signingValue(key: String, env: String): String? =
    keystoreProps.getProperty(key) ?: System.getenv(env)

android {
    namespace = "com.learntosolveit.pictureoftheday.firetv"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.learntosolveit.pictureoftheday.firetv"
        minSdk = 22        // Fire OS 5.x and newer
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"

        // The page the app shows: the site's TV mode (see ui/js/tv-mode.js)
        buildConfigField("String", "START_URL", "\"https://picture.learntosolveit.com/?tv=1\"")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        val storePath = signingValue("storeFile", "FIRETV_KEYSTORE_FILE")
        if (storePath != null) {
            create("release") {
                storeFile = file(storePath)
                storePassword = signingValue("storePassword", "FIRETV_KEYSTORE_PASSWORD")
                keyAlias = signingValue("keyAlias", "FIRETV_KEY_ALIAS")
                keyPassword = signingValue("keyPassword", "FIRETV_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
