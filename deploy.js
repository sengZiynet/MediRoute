import hre from "hardhat";

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const HospitalNetwork = await hre.ethers.getContractFactory("HospitalNetwork");
  const contract = await HospitalNetwork.deploy();
  await contract.waitForDeployment();

  console.log("HospitalNetwork deployed to:", await contract.getAddress());
  console.log("Deployer:", deployer.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
