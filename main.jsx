import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserProvider, Contract } from "ethers";
import { Activity, ArrowRight, BedDouble, HeartPulse, Hospital, MapPin, ShieldCheck, Stethoscope, TicketCheck, Wallet } from "lucide-react";
import { contractAbi } from "./contractAbi";
import "./index.css";

const MONAD = {
  chainId: "0x279F",
  chainName: "Monad Testnet",
  nativeCurrency: { name: "Monad", symbol: "MON", decimals: 18 },
  rpcUrls: ["https://testnet-rpc.monad.xyz"],
  blockExplorerUrls: ["https://testnet.monadscan.com"]
};

const DEMO_HOSPITALS = [
  { id: 1, name: "İstanbul Acıbadem", location: "Kadıkoy, İstanbul", emergencyLoad: 42, cardiologyOccupancy: 58, freeBeds: 18, deviceAvailability: 92, status: 0 },
  { id: 2, name: "Anadolu Sağlık Merkezi", location: "Ümraniye, İstanbul", emergencyLoad: 71, cardiologyOccupancy: 82, freeBeds: 7, deviceAvailability: 68, status: 1 },
  { id: 3, name: "Şehir Hastanesi", location: "Başakşehir, İstanbul", emergencyLoad: 88, cardiologyOccupancy: 94, freeBeds: 3, deviceAvailability: 54, status: 2 }
];

const COMPLAINTS = [
  { label: "Göğüs Ağrısı", value: "Göğüs Ağrısı", icon: HeartPulse },
  { label: "Nefes darlığı", value: "Nefes darlığı", icon: Activity },
  { label: "Kaza / Travma", value: "Kaza", icon: ShieldCheck },
  { label: "Yüksek ateş", value: "Yüksek ateş", icon: Stethoscope }
];

const statusMeta = [
  { label: "Yeşil", sub: "Uygun", color: "#43d4a2", bg: "rgba(67,212,162,.12)" },
  { label: "Sarı", sub: "Yoğun", color: "#f6c76a", bg: "rgba(246,199,106,.12)" },
  { label: "Kırmızı", sub: "Aşırı yoğun", color: "#f66b78", bg: "rgba(246,107,120,.12)" }
];

function shortAddress(address) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function App() {
  const [account, setAccount] = useState("");
  const [hospitals, setHospitals] = useState(DEMO_HOSPITALS);
  const [complaint, setComplaint] = useState("Gogus agrisi");
  const [ticket, setTicket] = useState(null);
  const [issuing, setIssuing] = useState(false);
  const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS;

  const averageLoad = useMemo(
    () => Math.round(hospitals.reduce((sum, item) => sum + Number(item.emergencyLoad), 0) / hospitals.length),
    [hospitals]
  );

  useEffect(() => {
    if (!window.ethereum) return;
    window.ethereum.request({ method: "eth_accounts" }).then((accounts) => {
      if (accounts[0]) setAccount(accounts[0]);
    });
    const handleAccounts = (accounts) => setAccount(accounts[0] || "");
    window.ethereum.on("accountsChanged", handleAccounts);
    return () => window.ethereum.removeListener("accountsChanged", handleAccounts);
  }, []);

  async function connectWallet() {
    if (!window.ethereum) {
      console.error("[Wallet] No injected wallet provider found.");
      alert("MetaMask veya uyumlu bir Web3 cüzdanı gereklidir.");
      return;
    }
    console.debug("[Wallet] Connection requested", {
      isMetaMask: Boolean(window.ethereum.isMetaMask),
      currentChainId: window.ethereum.chainId
    });
    try {
      await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: MONAD.chainId }] });
    } catch (error) {
      if (error.code === 4902) {
        await window.ethereum.request({ method: "wallet_addEthereumChain", params: [MONAD] });
      } else {
        console.error("[Wallet] Could not switch to Monad Testnet.", error);
        throw error;
      }
    }
    console.debug("[Wallet] Requesting account approval from MetaMask.");
    let accounts;
    try {
      accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    } catch (error) {
      console.error("[Wallet] MetaMask account request failed or was rejected.", error);
      throw error;
    }
    console.debug("[Wallet] Account request completed.", { accountConnected: Boolean(accounts[0]) });
    setAccount(accounts[0]);
  }

  async function loadOnChainData() {
    if (!contractAddress || !window.ethereum) return;
    try {
      const provider = new BrowserProvider(window.ethereum);
      const contract = new Contract(contractAddress, contractAbi, provider);
      const rows = await contract.getAllHospitals();
      if (rows.length) {
        setHospitals(rows.map((row) => ({
          id: Number(row.id),
          name: row.name,
          location: row.location,
          emergencyLoad: Number(row.emergencyLoad),
          cardiologyOccupancy: Number(row.cardiologyOccupancy),
          freeBeds: Number(row.freeBeds),
          deviceAvailability: Number(row.deviceAvailability),
          status: Number(row.status)
        })));
      }
    } catch (error) {
      console.warn("On-chain veriler yüklenemedi, demo verileri kullanılıyor:", error);
    }
  }

  useEffect(() => { loadOnChainData(); }, [contractAddress]);

  function getRecommended() {
    const cardiology = complaint.toLowerCase().includes("gogus");
    const ranked = hospitals.map((hospital) => {
      let score = hospital.freeBeds * 2 + hospital.deviceAvailability + (100 - hospital.emergencyLoad);
      if (cardiology) score += 100 - hospital.cardiologyOccupancy;
      if (hospital.status === 2) score *= 0.25;
      if (hospital.status === 1) score *= 0.75;
      return { hospital, score };
    });
    return ranked.sort((a, b) => b.score - a.score)[0].hospital;
  }

  async function issueTicket() {
    setIssuing(true);
    const recommended = getRecommended();
    try {
      let result;
      const preflight = {
        accountPresent: Boolean(account),
        contractAddressPresent: Boolean(contractAddress),
        providerPresent: Boolean(window.ethereum),
        isMetaMask: Boolean(window.ethereum && window.ethereum.isMetaMask),
        walletChainId: window.ethereum ? window.ethereum.chainId : null
      };
      console.debug("[FastTrack] Preflight before on-chain/fallback check.", preflight);
      if (account && contractAddress && window.ethereum) {
        const provider = new BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        const contract = new Contract(contractAddress, contractAbi, signer);
        const tx = await contract.issueFastTrack(complaint, recommended.id);
        const receipt = await tx.wait();
        const count = await contract.ticketCount();
        result = { id: Number(count), hospital: hospitals.find((item) => item.id === recommended.id), txHash: receipt.hash };
      } else {
        console.warn("[FastTrack] Using demo-only fallback. Missing requirements:", {
          account: !account,
          contractAddress: !contractAddress,
          ethereumProvider: !window.ethereum
        });
        result = { id: Math.floor(100000 + Math.random() * 900000), hospital: recommended, txHash: null };
      }
      setTicket(result);
    } catch (error) {
      console.error(error);
      alert(error.reason || "Fast-Track bileti oluşturulamadı.");
    } finally {
      setIssuing(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-white/[0.06] bg-[#091421]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#54b9ff] text-[#08111f] shadow-[0_0_24px_rgba(84,185,255,.22)]">
              <Hospital size={22} strokeWidth={2.4} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight">MediRoute</span>
                <span className="rounded-md border border-[#54b9ff]/20 bg-[#54b9ff]/10 px-2 py-0.5 text-[10px] font-bold text-[#75c6ff]">MONAD</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">Acil durum ağı</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs text-slate-400 sm:flex">
              <span className="h-2 w-2 rounded-full bg-[#43d4a2] shadow-[0_0_10px_#43d4a2]" />Monad Testnet
            </div>
            <button onClick={connectWallet} className="flex items-center gap-2 rounded-xl bg-[#54b9ff] px-4 py-2.5 text-sm font-bold text-[#07111e] transition hover:bg-[#74c7ff]">
              <Wallet size={16} />{account ? shortAddress(account) : "Cüzdanı Bağla"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 py-7 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-[#54b9ff]">Canlı Durum Panosu</p>
            <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">Hastane yoğunluk görünümü</h1>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-400">
            <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#43d4a2]" />Yeşil</span>
            <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#f6c76a]" />Sarı</span>
            <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-[#f66b78]" />Kırmızı</span>
          </div>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section>
            <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metric label="Aktif Hastane" value={hospitals.length} icon={Hospital} />
              <Metric label="Ortalama Doluluk" value={`%${averageLoad}`} icon={Activity} />
              <Metric label="Bos Yatak" value={hospitals.reduce((sum, item) => sum + item.freeBeds, 0)} icon={BedDouble} />
              <Metric label="Uygun Cihaz" value={`%${Math.round(hospitals.reduce((sum, item) => sum + item.deviceAvailability, 0) / hospitals.length)}`} icon={Stethoscope} />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              {hospitals.map((item) => {
                const meta = statusMeta[item.status] || statusMeta[0];
                return (
                  <article key={item.id} className="glass rounded-2xl p-5">
                    <div className="mb-5 flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="grid h-11 w-11 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.04] text-[#75c6ff]"><Hospital size={20} /></div>
                        <div>
                          <h2 className="font-bold text-slate-100">{item.name}</h2>
                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin size={12} />{item.location}</p>
                        </div>
                      </div>
                      <div className="rounded-lg px-2.5 py-1.5 text-right" style={{ background: meta.bg }}>
                        <span className="block text-xs font-bold" style={{ color: meta.color }}>{meta.label}</span>
                        <span className="text-[10px] text-slate-500">{meta.sub}</span>
                      </div>
                    </div>
                    <Progress label="Acil yoğunluk" value={item.emergencyLoad} color={item.emergencyLoad >= 85 ? "#f66b78" : item.emergencyLoad >= 65 ? "#f6c76a" : "#43d4a2"} />
                    <Progress label="Kardiyoloji doluluk" value={item.cardiologyOccupancy} color={item.cardiologyOccupancy >= 90 ? "#f66b78" : item.cardiologyOccupancy >= 75 ? "#f6c76a" : "#54b9ff"} />
                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-4">
                      <div><p className="text-[11px] text-slate-500">Boş yatak</p><p className="mt-1 text-xl font-bold">{item.freeBeds}</p></div>
                      <div><p className="text-[11px] text-slate-500">Cihaz uygunluğu</p><p className="mt-1 text-xl font-bold">%{item.deviceAvailability}</p></div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <aside className="glass h-fit rounded-2xl p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#54b9ff]/10 text-[#54b9ff]"><TicketCheck size={20} /></div>
              <div><h2 className="font-bold">Fast-Track Başvuru</h2><p className="text-xs text-slate-500">Hızlı triyaj yönlendirmesi</p></div>
            </div>
            <label className="mb-2 block text-xs font-bold text-slate-400">Şikayet seçin</label>
            <div className="grid grid-cols-2 gap-2">
              {COMPLAINTS.map((item) => {
                const Icon = item.icon;
                const active = complaint === item.value;
                return (
                  <button key={item.value} onClick={() => setComplaint(item.value)} className={`flex min-h-16 items-center gap-2 rounded-xl border p-3 text-left text-xs transition ${active ? "border-[#54b9ff]/50 bg-[#54b9ff]/10 text-[#82cfff]" : "border-white/[0.07] bg-white/[0.025] text-slate-400 hover:border-white/[0.14]"}`}>
                    <Icon size={16} className="shrink-0" />{item.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 rounded-xl border border-white/[0.06] bg-[#07111d] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Önerilen hastane</p>
              <div className="mt-3 flex items-center justify-between">
                <div><p className="font-bold">{getRecommended().name}</p><p className="mt-1 text-xs text-slate-500">{getRecommended().location}</p></div>
                <div className="h-3 w-3 rounded-full" style={{ background: statusMeta[getRecommended().status].color, boxShadow: `0 0 12px ${statusMeta[getRecommended().status].color}` }} />
              </div>
            </div>
            <button onClick={issueTicket} disabled={issuing} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#54b9ff] py-3.5 text-sm font-bold text-[#07111e] transition hover:bg-[#74c7ff] disabled:opacity-60">
              {issuing ? "Bilet oluşturuluyor..." : "Fast-Track Bileti Oluştur"}{!issuing && <ArrowRight size={16} />}
            </button>
            {ticket && (
              <div className="mt-4 rounded-xl border border-[#43d4a2]/20 bg-[#43d4a2]/[0.07] p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#72ddb8]"><TicketCheck size={16} /> Bilet #{ticket.id}</div>
                <p className="mt-2 text-xs text-slate-400">Yönlendirme: <span className="font-bold text-slate-200">{ticket.hospital.name}</span></p>
                {ticket.txHash && <p className="mt-1 truncate text-[10px] text-slate-500">Tx: {ticket.txHash}</p>}
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}

function Metric({ label, value, icon: Icon }) {
  return (
    <div className="glass flex items-center gap-3 rounded-xl px-4 py-3.5">
      <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#54b9ff]/10 text-[#75c6ff]"><Icon size={17} /></div>
      <div><p className="text-[10px] text-slate-500">{label}</p><p className="mt-0.5 text-lg font-bold">{value}</p></div>
    </div>
  );
}

function Progress({ label, value, color }) {
  return (
    <div className="mt-4">
      <div className="mb-2 flex justify-between text-xs"><span className="text-slate-500">{label}</span><span className="font-bold text-slate-300">%{value}</span></div>
      <div className="progress-track h-1.5 rounded-full"><span style={{ width: `${value}%`, background: color }} /></div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
