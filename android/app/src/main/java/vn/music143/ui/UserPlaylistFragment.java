package vn.music143.ui;

import android.view.LayoutInflater;
import android.view.ViewGroup;

import java.util.List;

import vn.music143.data.Groups;
import vn.music143.data.Store;
import vn.music143.databinding.FragmentPlaylistsBinding;
import vn.music143.databinding.ItemPlaylistBinding;
import vn.music143.model.SongGroup;

/** The person's playlists: create, rename, delete. */
public class UserPlaylistFragment extends Page<FragmentPlaylistsBinding> {
    private final Rows<SongGroup, ItemPlaylistBinding> rows = new Rows<>(g -> g.to, ItemPlaylistBinding::inflate, (v, g, i) -> {
        String id = g.to.substring("/playlist/".length());
        v.cover.show(g);
        v.title.setText(g.name);
        v.sub.setText(g.sub);
        v.edit.setContentDescription("Rename " + g.name);
        v.delete.setContentDescription("Delete " + g.name);
        v.edit.setOnClickListener(x -> Sheets.renamePlaylist(requireActivity(), id, g.name));
        v.delete.setOnClickListener(x -> Sheets.deletePlaylist(requireActivity(), id, g.name, () -> {}));
        v.getRoot().setOnClickListener(x -> main().open(g.to));
    });

    @Override
    protected FragmentPlaylistsBinding inflate(LayoutInflater i, ViewGroup p) {
        return FragmentPlaylistsBinding.inflate(i, p, false);
    }

    @Override
    protected void setup() {
        Ui.padTop(ui.getRoot());
        ui.list.setAdapter(rows);
        ui.back.setOnClickListener(v -> requireActivity().getOnBackPressedDispatcher().onBackPressed());
        ui.create.setOnClickListener(v -> Sheets.createPlaylist(main()));
    }

    @Override
    protected void render() {
        List<SongGroup> all = Groups.of(Groups.playlists());
        rows.submit(all);
        Ui.show(ui.empty, all.isEmpty());
        ui.empty.setText(Store.get().ready() ? "No playlists yet. Tap the button at the top right to create your first one." : "Loading…");
    }
}
