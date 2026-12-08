import styles from "./CodQr.module.css";

// Codul QR pentru Google / Microsoft Authenticator, plus cheia pentru introducere manuală
export default function CodQr({ qr, secret }) {
  const grupat = secret.match(/.{1,4}/g).join(" ");
  return (
    <div className={styles.wrap}>
      <img src={qr} alt="Cod QR pentru aplicația Authenticator" className={styles.qr} data-testid="qr-2fa" />
      <p className={styles.manual}>
        Nu poți scana? Introdu manual cheia:
        <code className={styles.secret}>{grupat}</code>
      </p>
    </div>
  );
}
