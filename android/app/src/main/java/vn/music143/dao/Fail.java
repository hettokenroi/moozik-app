package vn.music143.dao;

import android.util.Log;

import com.google.firebase.FirebaseNetworkException;
import com.google.firebase.FirebaseTooManyRequestsException;
import com.google.firebase.auth.FirebaseAuthException;

/** Một lỗi đã đổi thành câu người dùng hiểu được, kèm tên ô nhập bị sai. */
public class Fail {
    public enum Field { NAME, EMAIL, PASSWORD, OLD, FORM }

    /** Nhận kết quả của một việc cần chờ. Không có lỗi thì {@code fail} là null. */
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
        if (e instanceof FirebaseNetworkException) return new Fail(Field.FORM, "Không có mạng. Kiểm tra kết nối rồi thử lại.");
        if (e instanceof FirebaseTooManyRequestsException) return new Fail(Field.FORM, "Thử sai quá nhiều lần. Đợi vài phút rồi thử lại.");
        String code = e instanceof FirebaseAuthException ? ((FirebaseAuthException) e).getErrorCode() : "";
        switch (code) {
            case "ERROR_EMAIL_ALREADY_IN_USE":
                return new Fail(Field.EMAIL, "Email này đã có tài khoản. Hãy đăng nhập.");
            case "ERROR_INVALID_EMAIL":
                return new Fail(Field.EMAIL, "Email chưa đúng, ví dụ: ten@gmail.com.");
            case "ERROR_WEAK_PASSWORD":
                return new Fail(Field.PASSWORD, "Mật khẩu này dễ đoán quá, thử mật khẩu dài hơn.");
            case "ERROR_INVALID_CREDENTIAL":
            case "ERROR_WRONG_PASSWORD":
            case "ERROR_USER_NOT_FOUND":
                return new Fail(password, password == Field.OLD ? "Mật khẩu hiện tại chưa đúng."
                        : "Email hoặc mật khẩu chưa đúng. Nếu bạn từng vào bằng Google, hãy bấm \"Tiếp tục với Google\".");
            case "ERROR_ACCOUNT_EXISTS_WITH_DIFFERENT_CREDENTIAL":
                return new Fail(Field.FORM, "Email này đã có tài khoản. Hãy đăng nhập bằng cách cũ.");
            case "ERROR_USER_MISMATCH":
                return new Fail(Field.FORM, "Đây không phải tài khoản Google bạn đang dùng trong app.");
            case "ERROR_REQUIRES_RECENT_LOGIN":
                return new Fail(Field.FORM, "Để an toàn, hãy đăng xuất, đăng nhập lại rồi thử lần nữa.");
            default:
                Log.e("Fail", "Lỗi Firebase", e);
                return new Fail(Field.FORM, "Firebase đang gặp lỗi. Thử lại sau ít phút.");
        }
    }
}
