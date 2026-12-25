# Trình quản lý đăng nhập được gọi bằng tên lớp, nên không được đổi tên hay xoá.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
