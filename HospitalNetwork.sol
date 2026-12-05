// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract HospitalNetwork {
    enum Status {
        Green,
        Yellow,
        Red
    }

    struct Hospital {
        uint256 id;
        string name;
        string location;
        uint8 emergencyLoad;
        uint8 cardiologyOccupancy;
        uint16 freeBeds;
        uint8 deviceAvailability;
        Status status;
        bool active;
        address provider;
        uint256 updatedAt;
    }

    struct FastTrackTicket {
        uint256 id;
        address patient;
        uint256 hospitalId;
        string complaint;
        uint256 priority;
        uint256 createdAt;
    }

    address public owner;
    uint256 public hospitalCount;
    uint256 public ticketCount;

    mapping(uint256 => Hospital) public hospitals;
    mapping(uint256 => FastTrackTicket) public tickets;

    event HospitalRegistered(uint256 indexed hospitalId, string name, address provider);
    event HospitalStatusUpdated(uint256 indexed hospitalId, Status status, uint256 updatedAt);
    event FastTrackIssued(uint256 indexed ticketId, address indexed patient, uint256 indexed hospitalId, uint256 priority);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyHospital(uint256 hospitalId) {
        require(hospitals[hospitalId].active, "Hospital inactive");
        require(hospitals[hospitalId].provider == msg.sender, "Only hospital provider");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function registerHospital(
        string calldata name,
        string calldata location,
        address provider
    ) external onlyOwner returns (uint256) {
        hospitalCount++;
        hospitals[hospitalCount] = Hospital({
            id: hospitalCount,
            name: name,
            location: location,
            emergencyLoad: 0,
            cardiologyOccupancy: 0,
            freeBeds: 0,
            deviceAvailability: 100,
            status: Status.Green,
            active: true,
            provider: provider,
            updatedAt: block.timestamp
        });

        emit HospitalRegistered(hospitalCount, name, provider);
        return hospitalCount;
    }

    function setHospitalStatus(
        uint256 hospitalId,
        uint8 emergencyLoad,
        uint8 cardiologyOccupancy,
        uint16 freeBeds,
        uint8 deviceAvailability
    ) external onlyHospital(hospitalId) {
        require(emergencyLoad <= 100, "Emergency load exceeds 100");
        require(cardiologyOccupancy <= 100, "Cardiology occupancy exceeds 100");
        require(deviceAvailability <= 100, "Device availability exceeds 100");

        Hospital storage hospital = hospitals[hospitalId];
        hospital.emergencyLoad = emergencyLoad;
        hospital.cardiologyOccupancy = cardiologyOccupancy;
        hospital.freeBeds = freeBeds;
        hospital.deviceAvailability = deviceAvailability;
        hospital.status = _calculateStatus(emergencyLoad, cardiologyOccupancy, freeBeds);
        hospital.updatedAt = block.timestamp;

        emit HospitalStatusUpdated(hospitalId, hospital.status, block.timestamp);
    }

    function issueFastTrack(
        string calldata complaint,
        uint256 preferredHospitalId
    ) external returns (uint256 ticketId, uint256 hospitalId) {
        hospitalId = preferredHospitalId;
        if (!hospitals[hospitalId].active) {
            hospitalId = _findBestHospital(complaint);
        }

        uint256 priority = _calculatePriority(complaint);
        ticketCount++;
        tickets[ticketCount] = FastTrackTicket({
            id: ticketCount,
            patient: msg.sender,
            hospitalId: hospitalId,
            complaint: complaint,
            priority: priority,
            createdAt: block.timestamp
        });

        ticketId = ticketCount;
        emit FastTrackIssued(ticketId, msg.sender, hospitalId, priority);
    }

    function findBestHospital(string calldata complaint) external view returns (uint256) {
        return _findBestHospital(complaint);
    }

    function getAllHospitals() external view returns (Hospital[] memory result) {
        result = new Hospital[](hospitalCount);
        for (uint256 i = 1; i <= hospitalCount; i++) {
            result[i - 1] = hospitals[i];
        }
    }

    function getHospitalTicketCount(uint256 hospitalId) external view returns (uint256 count) {
        for (uint256 i = 1; i <= ticketCount; i++) {
            if (tickets[i].hospitalId == hospitalId) count++;
        }
    }

    function _calculateStatus(
        uint8 emergencyLoad,
        uint8 cardiologyOccupancy,
        uint16 freeBeds
    ) private pure returns (Status) {
        if (emergencyLoad >= 85 || cardiologyOccupancy >= 90 || freeBeds == 0) return Status.Red;
        if (emergencyLoad >= 65 || cardiologyOccupancy >= 75 || freeBeds <= 8) return Status.Yellow;
        return Status.Green;
    }

    function _calculatePriority(string calldata complaint) private pure returns (uint256) {
        bytes32 key = keccak256(bytes(_lowercase(complaint)));
        if (key == keccak256(bytes("gogus agrisi")) ||
            key == keccak256(bytes("nefes darligi")) ||
            key == keccak256(bytes("bilincsizlik"))) return 5;
        if (key == keccak256(bytes("kaza")) ||
            key == keccak256(bytes("travma")) ||
            key == keccak256(bytes("siddetli agrilar"))) return 4;
        if (key == keccak256(bytes("ates")) ||
            key == keccak256(bytes("kusma")) ||
            key == keccak256(bytes("bas donmesi"))) return 3;
        return 2;
    }

    function _findBestHospital(string calldata complaint) private view returns (uint256) {
        uint256 bestId;
        uint256 bestScore;
        bool cardiologyCase = _contains(bytes(_lowercase(complaint)), bytes("gogus"));

        for (uint256 i = 1; i <= hospitalCount; i++) {
            Hospital memory hospital = hospitals[i];
            if (!hospital.active) continue;

            uint256 score = uint256(hospital.freeBeds) * 2 +
                uint256(hospital.deviceAvailability) +
                (100 - uint256(hospital.emergencyLoad));
            if (cardiologyCase) {
                score += (100 - uint256(hospital.cardiologyOccupancy));
            }
            if (hospital.status == Status.Red) score = score / 4;
            else if (hospital.status == Status.Yellow) score = (score * 3) / 4;

            if (score > bestScore) {
                bestScore = score;
                bestId = i;
            }
        }
        return bestId;
    }

    function _lowercase(string memory value) private pure returns (string memory) {
        bytes memory data = bytes(value);
        for (uint256 i = 0; i < data.length; i++) {
            if (data[i] >= 0x41 && data[i] <= 0x5A) {
                data[i] = bytes1(uint8(data[i]) + 32);
            }
        }
        return string(data);
    }

    function _contains(bytes memory value, bytes memory needle) private pure returns (bool) {
        if (needle.length == 0 || needle.length > value.length) return false;
        for (uint256 i = 0; i <= value.length - needle.length; i++) {
            bool matchValue = true;
            for (uint256 j = 0; j < needle.length; j++) {
                if (value[i + j] != needle[j]) {
                    matchValue = false;
                    break;
                }
            }
            if (matchValue) return true;
        }
        return false;
    }
}
