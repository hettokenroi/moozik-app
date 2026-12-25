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

/** The shared frame of all pages: redrawn whenever the data or the current song changes. */
abstract class Page<B extends ViewBinding> extends Fragment {
    protected B ui;

    protected abstract B inflate(LayoutInflater inflater, ViewGroup parent);

    /** Sets up buttons and adapters. Runs once. */
    protected abstract void setup();

    /** Fills in the latest data. */
    protected abstract void render();

    /** The colour behind the status bar, used to pick light or dark icons. */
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
        // Fill in right away, so coming back to a page keeps its scroll position.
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
