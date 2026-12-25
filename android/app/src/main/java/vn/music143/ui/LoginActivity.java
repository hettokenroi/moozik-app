package vn.music143.ui;

import android.content.Intent;
import android.os.Bundle;

import androidx.annotation.Nullable;

import vn.music143.App;
import vn.music143.dao.Fail;
import vn.music143.dao.UserDao;
import vn.music143.databinding.ActivityLoginBinding;

public class LoginActivity extends AuthActivity {
    private ActivityLoginBinding ui;

    @Override
    protected void onCreate(@Nullable Bundle saved) {
        super.onCreate(saved);
        ui = ActivityLoginBinding.inflate(getLayoutInflater());
        show(ui.getRoot());
        ui.login.setOnClickListener(v -> login());
        ui.password.getEditText().setOnEditorActionListener((v, id, e) -> {
            login();
            return true;
        });
        ui.google.setOnClickListener(v -> GoogleLogin.ask(this, token -> {
            busy(true);
            UserDao.loginGoogle(token, this::done);
        }));
        ui.forgot.setOnClickListener(v -> Dialogs.form(this, "Quên mật khẩu", "Nhập email của bạn. App sẽ gửi thư có đường dẫn để đặt mật khẩu mới.", "Gửi thư")
                .field(Fail.Field.EMAIL, "Email", Ui.text(ui.email).trim(), Dialogs.EMAIL)
                .show((form, done) -> UserDao.sendReset(form.get(0), fail -> {
                    if (fail == null) App.say("Nếu email này có tài khoản, thư đặt lại mật khẩu đang tới. Nhớ xem cả mục Thư rác.");
                    done.done(fail);
                })));
        ui.register.setOnClickListener(v -> startActivity(new Intent(this, RegisterActivity.class)));
    }

    private void login() {
        // Phím Enter báo hai lần (nhấn và nhả), nên đang gửi thì bỏ qua.
        if (!ui.login.isEnabled()) return;
        busy(true);
        UserDao.login(Ui.text(ui.email), Ui.text(ui.password), this::done);
    }

    private void done(Fail fail) {
        // Đăng nhập được rồi thì giữ nút mờ tới khi vào app.
        if (fail != null) busy(false);
        Ui.fail(fail, ui.error, Fail.Field.EMAIL, ui.email, Fail.Field.PASSWORD, ui.password);
    }

    private void busy(boolean on) {
        ui.login.setEnabled(!on);
        ui.google.setEnabled(!on);
        ui.login.setText(on ? "Đang đăng nhập…" : "Đăng nhập");
    }
}
