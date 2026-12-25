package vn.music143.ui;

import android.app.Activity;
import android.text.InputFilter;
import android.text.InputType;
import android.view.WindowManager;
import android.widget.ArrayAdapter;
import android.widget.Button;

import androidx.appcompat.app.AlertDialog;

import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.android.material.textfield.TextInputLayout;

import java.util.ArrayList;
import java.util.List;

import vn.music143.R;
import vn.music143.dao.Fail;
import vn.music143.databinding.DialogFieldsBinding;

/** Confirmation dialogs and dialogs with fields. */
final class Dialogs {
    private Dialogs() {}

    static final int TEXT = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES;
    static final int EMAIL = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS;
    static final int PASSWORD = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD;

    static void confirm(Activity a, String title, String text, String action, Runnable yes) {
        AlertDialog d = new MaterialAlertDialogBuilder(a).setTitle(title).setMessage(text).setNegativeButton("Cancel", null).setPositiveButton(action, (x, y) -> yes.run()).show();
        d.getButton(AlertDialog.BUTTON_POSITIVE).setTextColor(Ui.color(a, R.color.danger));
    }

    static Form form(Activity a, String title, String text, String action) {
        return new Form(a, title, text, action);
    }

    interface Save {
        /** Calls {@code done} after saving: on an error the dialog stays and shows it, otherwise it closes. */
        void save(Form form, Fail.Done done);
    }

    static final class Form {
        private final Activity a;
        private final String title;
        private final String action;
        private final DialogFieldsBinding ui;
        private final List<Object> boxes = new ArrayList<>();
        private boolean danger;

        private Form(Activity a, String title, String text, String action) {
            this.a = a;
            this.title = title;
            this.action = action;
            ui = DialogFieldsBinding.inflate(a.getLayoutInflater());
            Ui.show(ui.text, text != null);
            ui.text.setText(text);
            Ui.show(ui.one, false);
        }

        Form field(Fail.Field name, String label, String value, int type) {
            TextInputLayout box = boxes.isEmpty() ? ui.one : ui.two;
            Ui.show(box, true);
            box.setHint(label);
            box.getEditText().setInputType(type);
            box.getEditText().setFilters(new InputFilter[]{new InputFilter.LengthFilter(name == Fail.Field.NAME ? 60 : 200)});
            box.getEditText().setText(value);
            if (type == PASSWORD) box.setEndIconMode(TextInputLayout.END_ICON_PASSWORD_TOGGLE);
            boxes.add(name);
            boxes.add(box);
            return this;
        }

        Form choice(List<String> names, String chosen) {
            Ui.show(ui.choice, true);
            ui.choices.setAdapter(new ArrayAdapter<>(a, android.R.layout.simple_list_item_1, names));
            ui.choices.setText(chosen, false);
            return this;
        }

        Form danger() {
            danger = true;
            return this;
        }

        String get(int i) {
            return Ui.text((TextInputLayout) boxes.get(i * 2 + 1));
        }

        String chosen() {
            return ui.choices.getText().toString();
        }

        void show(Save save) {
            AlertDialog d = new MaterialAlertDialogBuilder(a).setTitle(title).setView(ui.getRoot()).setNegativeButton("Cancel", null).setPositiveButton(action, null).create();
            if (!boxes.isEmpty()) d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
            d.show();
            Button ok = d.getButton(AlertDialog.BUTTON_POSITIVE);
            if (danger) ok.setTextColor(Ui.color(a, R.color.danger));
            Runnable go = () -> {
                ok.setEnabled(false);
                save.save(this, fail -> {
                    if (!d.isShowing()) return;
                    ok.setEnabled(true);
                    Ui.fail(fail, ui.error, boxes.toArray());
                    if (fail == null) d.dismiss();
                });
            };
            ok.setOnClickListener(v -> go.run());
            if (boxes.isEmpty()) return;
            TextInputLayout first = (TextInputLayout) boxes.get(1);
            first.getEditText().requestFocus();
            first.getEditText().setSelection(first.getEditText().length());
            ((TextInputLayout) boxes.get(boxes.size() - 1)).getEditText().setOnEditorActionListener((v, id, e) -> {
                if (d.isShowing() && ok.isEnabled()) go.run();
                return true;
            });
        }
    }
}
