package vn.music143.ui;

import android.app.Activity;
import android.os.CancellationSignal;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import vn.music143.App;

/** Mở bảng chọn tài khoản Google của máy và lấy mã đăng nhập cho Firebase. */
final class GoogleLogin {
    private GoogleLogin() {}

    interface Token {
        void got(String idToken);
    }

    static void ask(Activity a, Token done) {
        // Mã này chỉ có trong google-services.json sau khi đã bật đăng nhập Google trong Firebase.
        int id = a.getResources().getIdentifier("default_web_client_id", "string", a.getPackageName());
        if (id == 0) {
            App.say("App chưa bật đăng nhập bằng Google. Dùng email và mật khẩu nhé.");
            return;
        }
        GetSignInWithGoogleOption google = new GetSignInWithGoogleOption.Builder(a.getString(id)).build();
        CredentialManager.create(a).getCredentialAsync(a, new GetCredentialRequest.Builder().addCredentialOption(google).build(), new CancellationSignal(), ContextCompat.getMainExecutor(a),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse r) {
                        Credential c = r.getCredential();
                        if (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) done.got(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken());
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) return;
                        Log.e("GoogleLogin", "Không lấy được tài khoản Google", e);
                        App.say(e instanceof NoCredentialException ? "Máy này chưa có tài khoản Google. Thêm tài khoản trong Cài đặt của máy rồi thử lại."
                                : "Chưa đăng nhập được bằng Google. Thử lại, hoặc dùng email và mật khẩu.");
                    }
                });
    }
}
