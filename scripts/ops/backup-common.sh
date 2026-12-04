# Sourced by backup.sh and restore.sh.
backup_prefix=rivalhub-self-hosted/
backup_key_pattern='^rivalhub-self-hosted/([0-9]{10})-[a-f0-9]{16}\.tar\.age$'

crypt_backup() {
  : "${RIVALHUB_BACKUP_KEY_FILE:?Set RIVALHUB_BACKUP_KEY_FILE to the independent passphrase file}"
  [[ -s "$RIVALHUB_BACKUP_KEY_FILE" ]] || { echo "Backup key file is empty or missing." >&2; return 1; }
  AGE_PASSPHRASE_FD=3 age -j batchpass "$@" 3<"$RIVALHUB_BACKUP_KEY_FILE"
}

r2() {
  : "${RIVALHUB_R2_BUCKET:?Set RIVALHUB_R2_BUCKET}"
  if [[ ! ${RIVALHUB_R2_ACCOUNT_ID:-} =~ ^[a-f0-9]{32}$ ]]; then
    echo "RIVALHUB_R2_ACCOUNT_ID must be the Cloudflare account ID." >&2
    return 1
  fi
  aws --no-cli-pager --region auto \
    --endpoint-url "https://${RIVALHUB_R2_ACCOUNT_ID}.r2.cloudflarestorage.com" s3api "$@"
}
