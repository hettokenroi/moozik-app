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
        ui.forgot.setOnClickListener(v -> Dialogs.form(this, "Forgot password", "Enter your email and we'll send you a link to set a new password.", "Send link")
                .field(Fail.Field.EMAIL, "Email", Ui.text(ui.email).trim(), Dialogs.EMAIL)
                .show((form, done) -> UserDao.sendReset(form.get(0), fail -> {
                    if (fail == null) App.say("If this email has an account, a reset link is on its way. Check your spam folder too.");
                    done.done(fail);
                })));
        ui.register.setOnClickListener(v -> startActivity(new Intent(this, RegisterActivity.class)));
    }

    private void login() {
        // The Enter key reports twice (down and up), so ignore it while sending.
        if (!ui.login.isEnabled()) return;
        busy(true);
        UserDao.login(Ui.text(ui.email), Ui.text(ui.password), this::done);
    }

    private void done(Fail fail) {
        // After signing in, keep the button dimmed until the app opens.
        if (fail != null) busy(false);
        Ui.fail(fail, ui.error, Fail.Field.EMAIL, ui.email, Fail.Field.PASSWORD, ui.password);
    }

    private void busy(boolean on) {
        ui.login.setEnabled(!on);
        ui.google.setEnabled(!on);
        ui.login.setText(on ? "Logging in…" : "Log in");
    }
}
