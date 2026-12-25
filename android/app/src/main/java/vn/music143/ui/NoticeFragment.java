package vn.music143.ui;

import android.view.LayoutInflater;
import android.view.ViewGroup;

import vn.music143.R;
import vn.music143.dao.UserDao;
import vn.music143.data.Store;
import vn.music143.databinding.FragmentPlaylistsBinding;
import vn.music143.databinding.ItemNoticeBinding;
import vn.music143.model.Notice;

/** Thông báo: album mới, đăng nhập trên máy lạ, đổi mật khẩu. */
public class NoticeFragment extends Page<FragmentPlaylistsBinding> {
    private long seen;
    private final Rows<Notice, ItemNoticeBinding> rows = new Rows<>(n -> n.text + n.at, ItemNoticeBinding::inflate, (v, n, i) -> {
        Ui.show(v.cover, n.song != null);
        if (n.song != null) v.cover.show(n.song);
        v.icon.setImageResource(n.kind.equals("login") ? R.drawable.ic_device : n.kind.equals("password") ? R.drawable.ic_key : n.kind.equals("linked") ? R.drawable.ic_link : R.drawable.ic_welcome);
        v.title.setText(n.text);
        v.sub.setText(n.detail);
        v.when.setText(Ui.ago(n.at));
        Ui.show(v.dot, n.at > seen);
        v.getRoot().setOnClickListener(x -> main().open(n.to));
    });

    @Override
    protected FragmentPlaylistsBinding inflate(LayoutInflater i, ViewGroup p) {
        return FragmentPlaylistsBinding.inflate(i, p, false);
    }

    @Override
    protected void setup() {
        Ui.padTop(ui.getRoot());
        ui.title.setText(R.string.thong_bao);
        Ui.show(ui.create, false);
        ui.list.setAdapter(rows);
        ui.back.setOnClickListener(v -> requireActivity().getOnBackPressedDispatcher().onBackPressed());
        // Giữ dấu chấm của mục mới trong lần xem này, nhưng ghi lại là đã xem.
        seen = Store.get().seen;
        UserDao.setSeen();
    }

    @Override
    protected void render() {
        rows.submit(Store.get().feed());
    }
}
