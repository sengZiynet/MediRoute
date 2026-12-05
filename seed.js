import hre from "hardhat";
import "dotenv/config";

async function main() {
  const contractAddress = process.env.VITE_CONTRACT_ADDRESS;
  if (!contractAddress) throw new Error("VITE_CONTRACT_ADDRESS .env dosyasinda tanimli degil.");

  const [provider] = await hre.ethers.getSigners();
  const contract = await hre.ethers.getContractAt("HospitalNetwork", contractAddress);

  const hospitals = [
    ["Istanbul Acibadem", "Kadikoy, Istanbul", 42, 58, 18, 92],
    ["Anadolu Saglik Merkezi", "Umraniye, Istanbul", 71, 82, 7, 68],
    ["Sehir Hastanesi", "Basaksehir, Istanbul", 88, 94, 3, 54]
  ];

  for (const [name, location, emergency, cardiology, beds, devices] of hospitals) {
    const tx = await contract.registerHospital(name, location, provider.address);
    const receipt = await tx.wait();
    const count = await contract.hospitalCount();
    const statusTx = await contract.setHospitalStatus(count, emergency, cardiology, beds, devices);
    await statusTx.wait();
    console.log(`${name}: registered in block ${receipt.blockNumber}`);
  }

  console.log("Seed complete.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
