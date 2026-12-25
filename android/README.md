# Moozik App cho Android

Viết bằng Java, chạy trên Android 7.0 trở lên. Dùng chung tài khoản và dữ liệu với bản web.

## Chạy thử, không cần tài khoản Firebase

Cần Android Studio, và Node.js cùng Java 21 như bản web.

1. Ở thư mục ngoài chạy `npm install`, rồi `npm run emulators`. Để cửa sổ đó mở.
2. Mở Android Studio, chọn **Open**, chọn thư mục `android` này. Bật một máy ảo.
3. Trong thư mục `android` chạy:

```
gradlew installDebug -Pthu
```

Trên Mac và Linux, gõ `./gradlew` thay cho `gradlew`.

Bản này chỉ chạy trên máy ảo, vì nó nối vào Firebase giả lập trên máy tính.

## Chạy với Firebase của bạn

1. Tạo project Firebase theo [README ở thư mục ngoài](../README.md).
2. Vào **Project settings > Your apps**, thêm một **Android app** với tên package `vn.music143`.
3. Tải `google-services.json`, bỏ vào thư mục `android/app`.
4. Trong Android Studio bấm **Run**.

### Muốn có đăng nhập Google

Google chỉ cho đăng nhập khi biết khoá ký của máy build, mỗi máy một khoá.

1. Bật **Google** trong **Firebase > Authentication**.
2. Chạy `gradlew signingReport`, chép dòng SHA-1.
3. Vào **Project settings**, chọn app Android, bấm **Add fingerprint** rồi dán vào.
4. Tải lại `google-services.json`, thay file cũ.

## Hay gặp

- **Báo thiếu `google-services.json`:** bạn chưa làm bước 3 ở trên, hoặc quên `-Pthu` khi chạy thử.
- **Windows báo đường dẫn quá dài:** chuyển project tới chỗ ngắn hơn, ví dụ `D:\moozik`.

## Code nằm ở đâu

Tất cả nằm trong `app/src/main/java/vn/music143/`.

- `ui/`: từng màn hình
- `dao/`: ghi dữ liệu lên Firebase
- `data/`: đọc dữ liệu và kho nhạc mẫu
- `player/`: phát nhạc, hàng chờ, phát khi tắt màn hình
- `art/`: vẽ bìa và đĩa từ nốt nhạc
- `model/`: các kiểu dữ liệu

Nhạc mẫu nằm ở `app/src/main/assets/audio`, danh sách ở `assets/catalog.json`.
