package vn.music143.dao;

import android.util.Log;

import com.google.firebase.FirebaseNetworkException;
import com.google.firebase.FirebaseTooManyRequestsException;
import com.google.firebase.auth.FirebaseAuthException;

/** An error turned into something people can understand, along with the field it belongs to. */
public class Fail {
    public enum Field { NAME, EMAIL, PASSWORD, OLD, FORM }

    /** Receives the result of something that takes time. {@code fail} is null when all went well. */
    public interface Done {
        void done(Fail fail);
    }

    public final Field field;
    public final String text;

    public Fail(Field field, String text) {
        this.field = field;
        this.text = text;
    }

    static Fail of(Exception e, Field password) {
        if (e instanceof FirebaseNetworkException) return new Fail(Field.FORM, "You're offline. Check your connection and try again.");
        if (e instanceof FirebaseTooManyRequestsException) return new Fail(Field.FORM, "Too many failed attempts. Wait a few minutes and try again.");
        String code = e instanceof FirebaseAuthException ? ((FirebaseAuthException) e).getErrorCode() : "";
        switch (code) {
            case "ERROR_EMAIL_ALREADY_IN_USE":
                return new Fail(Field.EMAIL, "This email already has an account. Log in instead.");
            case "ERROR_INVALID_EMAIL":
                return new Fail(Field.EMAIL, "That email doesn't look right. Example: name@gmail.com.");
            case "ERROR_WEAK_PASSWORD":
                return new Fail(Field.PASSWORD, "That password is too easy to guess. Try a longer one.");
            case "ERROR_INVALID_CREDENTIAL":
            case "ERROR_WRONG_PASSWORD":
            case "ERROR_USER_NOT_FOUND":
                return new Fail(password, password == Field.OLD ? "That is not your current password."
                        : "Wrong email or password. If you signed up with Google, press \"Continue with Google\".");
            case "ERROR_ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL":
                return new Fail(Field.FORM, "This email already has an account. Sign in the way you did before.");
            case "ERROR_USER_MISMATCH":
                return new Fail(Field.FORM, "That is not the Google account you use in this app.");
            case "ERROR_REQUIRES_RECENT_LOGIN":
                return new Fail(Field.FORM, "To keep your account safe, log out, log back in and try again.");
            default:
                Log.e("Fail", "Firebase error", e);
                return new Fail(Field.FORM, "Firebase is having a problem. Try again in a few minutes.");
        }
    }
}
