# Các phần bật thêm

App chạy được mà không cần những phần này.

## Lưu file nhạc lên Firebase

Khi chưa bật, nhạc bạn tự thêm chỉ nằm trên máy đã thêm. Firebase bắt project phải ở gói Blaze (cần gắn thẻ).

1. Trong Firebase bấm **Upgrade**, chọn **Blaze**. Nên đặt luôn mức cảnh báo chi phí.
2. Vào **Storage**, bấm **Get started**. Chọn nơi đặt là `us-central1`, `us-east1` hoặc `us-west1` để có phần dùng miễn phí. Chọn rồi không đổi được.
3. Điền `VITE_FIREBASE_STORAGE_BUCKET` trong `.env.local`.
4. Chạy `npx firebase deploy --only storage` để đưa luật bảo mật lên, rồi `npm run deploy`.
5. Với bản Android, đổi `UPLOAD` trong `App.java` thành `true` rồi build lại.

## Thêm nhạc cho mọi người nghe

Cần bật Storage trước. Chỉ người quản lý mới đưa được nhạc vào kho chung.

Muốn cho ai làm quản lý: mở **Firestore**, tạo collection `admins`, thêm một document có ID là User UID của người đó (xem trong **Authentication**), nội dung để trống. Người đó tải lại web, bấm dấu cộng ở Thư viện sẽ thấy mục "Đưa nhạc vào kho chung".

Chỉ đưa lên nhạc mà bạn có quyền chia sẻ.

## Đăng nhập bằng Facebook

Chỉ có trên bản web.

1. Tạo app ở https://developers.facebook.com.
2. Điền App ID và App Secret vào **Firebase > Authentication > Facebook**. Đừng ghi App Secret vào code.
3. Đổi `VITE_FACEBOOK` thành `true` trong `.env.local`.

## Dữ liệu nằm ở đâu

| Thứ | Nơi lưu | Ai xem được |
|---|---|---|
| Đăng nhập | Firebase Authentication | Chỉ chủ tài khoản |
| Hồ sơ, bài đã thích, playlist, bài nghe dở, thông báo | Firestore `users/{uid}` | Chỉ chủ tài khoản |
| Nhạc tự thêm | Storage `music/{uid}/`, tối đa 100 bài, 25 MB mỗi bài | Chỉ chủ tài khoản |
| Kho nhạc chung | Firestore `songs`, Storage `library/` | Ai đăng nhập cũng nghe được |
| Tổng lượt nghe, lượt thích | Firestore `stats` | Ai đăng nhập cũng thấy |

Chủ project Firebase xem được toàn bộ dữ liệu trong trang quản lý, trừ mật khẩu.
