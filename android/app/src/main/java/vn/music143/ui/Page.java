package vn.music143.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.viewbinding.ViewBinding;

import vn.music143.R;
import vn.music143.data.Store;
import vn.music143.player.Music;

/** Khung chung của các trang: vẽ lại mỗi khi dữ liệu hoặc nhạc đang phát thay đổi. */
abstract class Page<B extends ViewBinding> extends Fragment {
    protected B ui;

    protected abstract B inflate(LayoutInflater inflater, ViewGroup parent);

    /** Gắn nút bấm và adapter, chạy một lần. */
    protected abstract void setup();

    /** Điền dữ liệu mới nhất. */
    protected abstract void render();

    /** Màu nằm dưới thanh trạng thái, để chọn biểu tượng sáng hay tối. */
    int ground() {
        return Ui.color(requireContext(), R.color.bg);
    }

    MainActivity main() {
        return (MainActivity) requireActivity();
    }

    @NonNull
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup parent, @Nullable Bundle saved) {
        ui = inflate(inflater, parent);
        return ui.getRoot();
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle saved) {
        setup();
        Store.get().live().observe(getViewLifecycleOwner(), s -> render());
        Music.live().observe(getViewLifecycleOwner(), n -> render());
        // Điền ngay, để khi quay lại trang thì chỗ đang cuộn được giữ nguyên.
        render();
    }

    @Override
    public void onResume() {
        super.onResume();
        main().tintBars();
    }

    @Override
    public void onDestroyView() {
        super.onDestroyView();
        ui = null;
    }
}
