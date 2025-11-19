const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");

const app = express();
app.use(cors());
app.use(express.json());

// Load Service Account (Firebase Admin SDK)
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();


// ---------- TEST ENDPOINT ----------
app.get("/", (req, res) => {
  res.send("API eMoney Taekwondo ONLINE via Render.com");
});


// ---------- TAP CARD ----------
app.post("/tap", async (req, res) => {
  const { uid, lokasiId } = req.body;

  if (!uid || !lokasiId) {
    return res.json({ success: false, message: "uid dan lokasiId wajib ada" });
  }

  try {
    const result = await db.runTransaction(async (t) => {
      const userRef = db.collection("users").doc(uid);
      const lokasiRef = db.collection("locations").doc(lokasiId);

      const userSnap = await t.get(userRef);
      const lokasiSnap = await t.get(lokasiRef);

      if (!userSnap.exists) throw new Error("User tidak ditemukan");
      if (!lokasiSnap.exists) throw new Error("Lokasi tidak ditemukan");

      const harga = lokasiSnap.data().harga_latihan || 5000;
      const saldoAwal = userSnap.data().saldo || 0;

      if (saldoAwal < harga) throw new Error("Saldo tidak cukup");

      const saldoAkhir = saldoAwal - harga;

      t.update(userRef, { saldo: saldoAkhir });
      t.set(db.collection("transactions").doc(), {
        uid,
        lokasiId,
        tipe: "tap",
        harga,
        saldoAwal,
        saldoAkhir,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      return saldoAkhir;
    });

    res.json({ success: true, message: "TAP berhasil", sisaSaldo: result });

  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});


// ---------- TOPUP ----------
app.post("/topup", async (req, res) => {
  const { uid, amount } = req.body;

  if (!uid || !amount) {
    return res.json({ success: false, message: "uid dan amount wajib ada" });
  }

  try {
    const result = await db.runTransaction(async (t) => {
      const userRef = db.collection("users").doc(uid);
      const userSnap = await t.get(userRef);

      if (!userSnap.exists) throw new Error("User tidak ditemukan");

      const saldoAwal = userSnap.data().saldo || 0;
      const saldoAkhir = saldoAwal + Number(amount);

      t.update(userRef, { saldo: saldoAkhir });

      t.set(db.collection("transactions").doc(), {
        uid,
        tipe: "topup",
        amount,
        saldoAwal,
        saldoAkhir,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      return saldoAkhir;
    });

    res.json({ success: true, message: "TOPUP berhasil", saldo: result });

  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});


// ---------- START SERVER ----------
const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
