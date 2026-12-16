-- Whether the sign-in outlives the browser window ("Ghi nhớ đăng nhập").
ALTER TABLE "refresh_tokens" ADD COLUMN "is_persistent" BOOLEAN NOT NULL DEFAULT false;
