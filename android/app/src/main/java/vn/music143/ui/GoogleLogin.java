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

/** Opens the phone's Google account picker and gets a sign-in token for Firebase. */
final class GoogleLogin {
    private GoogleLogin() {}

    interface Token {
        void got(String idToken);
    }

    static void ask(Activity a, Token done) {
        // This id is only in google-services.json after Google sign-in is turned on in Firebase.
        int id = a.getResources().getIdentifier("default_web_client_id", "string", a.getPackageName());
        if (id == 0) {
            App.say("Google sign-in is not turned on yet. Use your email and password.");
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
                        Log.e("GoogleLogin", "Couldn't get the Google account", e);
                        App.say(e instanceof NoCredentialException ? "This phone has no Google account. Add one in the phone's settings and try again."
                                : "Couldn't sign in with Google. Try again, or use your email and password.");
                    }
                });
    }
}
