export const contractAbi = [
  "function hospitalCount() view returns (uint256)",
  "function ticketCount() view returns (uint256)",
  "function getAllHospitals() view returns ((uint256 id,string name,string location,uint8 emergencyLoad,uint8 cardiologyOccupancy,uint16 freeBeds,uint8 deviceAvailability,uint8 status,bool active,address provider,uint256 updatedAt)[])",
  "function findBestHospital(string complaint) view returns (uint256)",
  "function issueFastTrack(string complaint,uint256 preferredHospitalId) returns (uint256 ticketId,uint256 hospitalId)",
  "function tickets(uint256) view returns (uint256 id,address patient,uint256 hospitalId,string complaint,uint256 priority,uint256 createdAt)"
];
