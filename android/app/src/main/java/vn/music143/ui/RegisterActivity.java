package vn.music143.ui;

import android.os.Bundle;

import androidx.annotation.Nullable;

import vn.music143.dao.Fail;
import vn.music143.dao.UserDao;
import vn.music143.databinding.ActivityRegisterBinding;

public class RegisterActivity extends AuthActivity {
    private ActivityRegisterBinding ui;

    @Override
    protected void onCreate(@Nullable Bundle saved) {
        super.onCreate(saved);
        ui = ActivityRegisterBinding.inflate(getLayoutInflater());
        show(ui.getRoot());
        ui.register.setOnClickListener(v -> register());
        ui.password.getEditText().setOnEditorActionListener((v, id, e) -> {
            register();
            return true;
        });
        ui.login.setOnClickListener(v -> finish());
    }

    private void register() {
        // The Enter key reports twice (down and up), so ignore it while sending.
        if (!ui.register.isEnabled()) return;
        busy(true);
        UserDao.register(Ui.text(ui.name), Ui.text(ui.email), Ui.text(ui.password), fail -> {
            if (fail != null) busy(false);
            Ui.fail(fail, ui.error, Fail.Field.NAME, ui.name, Fail.Field.EMAIL, ui.email, Fail.Field.PASSWORD, ui.password);
        });
    }

    private void busy(boolean on) {
        ui.register.setEnabled(!on);
        ui.register.setText(on ? "Creating…" : "Create account");
    }
}
