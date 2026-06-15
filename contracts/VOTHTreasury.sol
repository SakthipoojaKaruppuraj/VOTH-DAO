// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract VOTHTreasury {

    uint256 public totalDonations;
    uint256 public donorCount;

    address public owner;
    address public multisig;

    mapping(address => uint256) public donations;
    mapping(address => bool) public isDonor;

    event DonationReceived(
        address indexed donor,
        uint256 amount
    );

    event FundsReleased(
        address indexed recipient,
        uint256 amount
    );

    event MultiSigUpdated(
        address indexed multisig
    );

    modifier onlyOwner() {
        require(
            msg.sender == owner,
            "Only owner"
        );
        _;
    }

    modifier onlyMultiSig() {
        require(
            msg.sender == multisig,
            "Only multisig"
        );
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function donate() external payable {
        require(
            msg.value > 0,
            "Donation must be greater than 0"
        );

        if (!isDonor[msg.sender]) {
            isDonor[msg.sender] = true;
            donorCount++;
        }

        donations[msg.sender] += msg.value;
        totalDonations += msg.value;

        emit DonationReceived(
            msg.sender,
            msg.value
        );
    }

    function setMultiSig(
        address _multisig
    )
        external
        onlyOwner
    {
        require(
            _multisig != address(0),
            "Invalid multisig"
        );

        multisig = _multisig;

        emit MultiSigUpdated(
            _multisig
        );
    }

    function releaseFunds(
        address payable recipient,
        uint256 amount
    )
        external
        onlyMultiSig
    {
        require(
            recipient != address(0),
            "Invalid recipient"
        );

        require(
            amount > 0,
            "Invalid amount"
        );

        require(
            address(this).balance >= amount,
            "Insufficient treasury balance"
        );

        (bool success, ) =
            recipient.call{value: amount}("");

        require(
            success,
            "Transfer failed"
        );

        emit FundsReleased(
            recipient,
            amount
        );
    }

    function getTreasuryBalance()
        public
        view
        returns (uint256)
    {
        return address(this).balance;
    }
}