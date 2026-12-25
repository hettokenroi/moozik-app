package vn.music143.ui;

import android.view.LayoutInflater;
import android.view.ViewGroup;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;
import androidx.viewbinding.ViewBinding;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** One adapter for every list: it only needs each item's key, its layout and how to fill it. */
class Rows<T, B extends ViewBinding> extends RecyclerView.Adapter<Rows.Holder<B>> {
    interface Key<T> {
        Object of(T item);
    }

    interface Inflate<B> {
        B inflate(LayoutInflater inflater, ViewGroup parent, boolean attach);
    }

    interface Bind<T, B> {
        void bind(B view, T item, int position);
    }

    static class Holder<B extends ViewBinding> extends RecyclerView.ViewHolder {
        final B view;

        Holder(B view) {
            super(view.getRoot());
            this.view = view;
        }
    }

    private final Key<T> key;
    private final Inflate<B> inflate;
    private final Bind<T, B> bind;
    private List<Object> keys = Collections.emptyList();
    private List<T> items = Collections.emptyList();

    Rows(Key<T> key, Inflate<B> inflate, Bind<T, B> bind) {
        this.key = key;
        this.inflate = inflate;
        this.bind = bind;
    }

    protected void fill(B view, T item, int position) {
        bind.bind(view, item, position);
    }

    List<T> items() {
        return items;
    }

    void submit(List<T> list) {
        List<Object> now = new ArrayList<>();
        for (T x : list) now.add(key.of(x));
        boolean same = now.equals(keys);
        items = list;
        keys = now;
        // With the same items, only refill the text and colours, so the list doesn't flicker or lose its scroll position.
        if (same) notifyItemRangeChanged(0, list.size(), "fill");
        else notifyDataSetChanged();
    }

    @NonNull
    @Override
    public Holder<B> onCreateViewHolder(@NonNull ViewGroup parent, int type) {
        return new Holder<>(inflate.inflate(LayoutInflater.from(parent.getContext()), parent, false));
    }

    @Override
    public void onBindViewHolder(@NonNull Holder<B> h, int position) {
        fill(h.view, items.get(position), position);
    }

    @Override
    public int getItemCount() {
        return items.size();
    }
}
