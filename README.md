# Moozik App

App nghe nhạc cho Android (viết bằng Java) và web, dùng chung tài khoản và dữ liệu trên Firebase.

![Trang chủ và trình phát của Moozik App](docs/moozik-app.png)

Nghe thử bản web: https://music143-2a9bb.web.app

## Làm được gì

- Đăng ký, đăng nhập bằng email hoặc Google
- Tìm bài, nghe theo album, nghệ sĩ, thể loại
- Tạo playlist, thả tim, nghe tiếp bài đang dở
- Hàng chờ, trộn bài, lặp lại, nghe khi tắt màn hình
- Thêm nhạc của riêng bạn, nghe được khi mất mạng
- Giao diện tối và sáng

## Chạy thử trong vài phút

Không cần tài khoản Firebase. Máy cần có [Node.js](https://nodejs.org) 22.12 trở lên và Java 21 trở lên.

```
git clone https://github.com/hettokenroi/moozik-app.git
cd moozik-app
npm install
npm run local
```

Mở http://localhost:5143 rồi đăng ký một tài khoản bất kỳ. Mọi thứ chạy ngay trên máy bạn, tắt đi là dữ liệu thử mất.

Bản Android: xem [android/README.md](android/README.md).

## Dùng Firebase của bạn

Muốn dữ liệu được lưu lại và đưa app lên mạng thì cần một project Firebase riêng, gói miễn phí là đủ.

1. Vào [Firebase](https://console.firebase.google.com), tạo project mới.
2. Mở **Authentication**, bật **Email/Password**. Muốn có nút Google thì bật thêm **Google**.
3. Mở **Firestore Database**, bấm tạo, chọn **production mode**.
4. Vào **Project settings > Your apps**, thêm một **Web app**.
5. Chép file `.env.example` thành `.env.local`, điền các giá trị Firebase vừa đưa cho bạn.
6. Nối thư mục này với project của bạn:

```
npx firebase login
npx firebase use --add
```

7. Đưa web và luật bảo mật lên:

```
npm run deploy
```

Từ đó `npm run dev` sẽ chạy trên máy bạn với dữ liệu thật.

Muốn lưu file nhạc lên Firebase, thêm nhạc cho mọi người nghe hoặc đăng nhập bằng Facebook, xem [docs/tuy-chon.md](docs/tuy-chon.md).

## Bảo mật

- Đừng đưa `.env.local`, `google-services.json`, `.firebaserc` và khoá ký app (`.jks`, `.keystore`) lên GitHub. File `.gitignore` đã chặn sẵn.
- Ai đọc và ghi được gì là do luật trong thư mục `firebase/` quyết định. Phải đưa luật này lên project của bạn trước khi cho người khác dùng app; `npm run deploy` làm luôn việc đó.
- Sửa luật xong thì chạy `npm test` để kiểm tra lại.

## Các lệnh

| Lệnh | Để làm gì |
|---|---|
| `npm run local` | Chạy web với Firebase giả lập trên máy |
| `npm run emulators` | Chỉ mở Firebase giả lập, dùng khi thử bản Android |
| `npm run dev` | Chạy web với project Firebase của bạn |
| `npm test` | Kiểm tra luật bảo mật |
| `npm run build` | Tạo bản web hoàn chỉnh trong `dist/` |
| `npm run deploy` | Đưa web và luật bảo mật lên Firebase |

## Code nằm ở đâu

- `android/`: app Android
- `src/screens/`: từng màn hình của bản web
- `src/player.ts`: phát nhạc, hàng chờ, trộn bài, lặp lại
- `src/store.ts`: tài khoản, playlist, yêu thích, đồng bộ với Firebase
- `src/styles.css`: màu, chữ, bố cục
- `firebase/`: luật bảo mật
- `scripts/songs.mjs`: nốt nhạc của 13 bài mẫu, sửa xong chạy `npm run music`

## Giấy phép

Code dùng giấy phép [MIT](LICENSE): bạn được dùng lại, sửa và chia sẻ, chỉ cần giữ lại file giấy phép.

Trong 13 bài nhạc mẫu, bảy bài là giai điệu đã hết hạn bảo hộ, sáu bài viết riêng cho app. Tất cả do `scripts/` tổng hợp ra và cũng theo giấy phép MIT.

Hai font Phudu và Be Vietnam Pro theo giấy phép SIL Open Font License, bản đầy đủ nằm trong `android/app/src/main/assets/licenses`.
