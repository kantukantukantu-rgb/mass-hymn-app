#!/usr/bin/env bash
# npx cap add android 로 만든 안드로이드 프로젝트에 성당용 설정을 덧붙임
set -euo pipefail
MAN=android/app/src/main/AndroidManifest.xml
# 1) 화면을 가로로 고정 (탭을 뒤집어도 가로 유지)
sed -i '0,/<activity/s//<activity android:screenOrientation="sensorLandscape"/' "$MAN"

# 2) 미사 중 화면이 꺼지지 않게 + 상단/하단 바 숨김(전체 화면)
ACT=$(find android/app/src/main/java -name MainActivity.java)
PKG=$(sed -n 's/^package \(.*\);/\1/p' "$ACT")
cat > "$ACT" <<JAVA
package $PKG;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
JAVA
# 3) 서명 키를 빌드 설정에 직접 지정 (빌드마다 같은 키 → 덮어 설치 가능)
#    + 빌드할 때마다 버전 번호를 올림 (GitHub 실행 번호 사용)
GR=android/app/build.gradle
sed -i "s/versionCode 1$/versionCode ${GITHUB_RUN_NUMBER:-1}/" "$GR"
sed -i "s/versionName \"1.0\"/versionName \"1.0.${GITHUB_RUN_NUMBER:-1}\"/" "$GR"
# 앱 도움말 창에 버전 번호 표시 (탭에 어느 버전이 깔렸는지 확인용)
sed -i "s/const BUILD = \"__BUILD__\"/const BUILD = \"1.0.${GITHUB_RUN_NUMBER:-1}\"/" www/index.html
cat >> "$GR" <<'GRADLE'

android {
    signingConfigs {
        debug {
            storeFile rootProject.file("../ci/debug.keystore")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }
    }
    buildTypes {
        debug { signingConfig signingConfigs.debug }
    }
}
GRADLE

# 4) 앱 아이콘(빛의 십자가)과 시작 화면 그림을 ci/res 의 것으로 바꿈
cp -r ci/res/. android/app/src/main/res/

echo "patched: $MAN, $ACT, icons"
