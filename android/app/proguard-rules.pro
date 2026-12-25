# The credential manager is looked up by class name, so it must not be renamed or removed.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
