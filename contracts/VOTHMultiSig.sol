// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IVOTHTreasury {
    function releaseFunds(
        address payable recipient,
        uint256 amount
    ) external;
}

contract VOTHMultiSig {

    IVOTHTreasury public treasury;

    address public owner;
    address public governance;

    address[] public owners;

    mapping(address => bool) public isOwner;

    uint256 public required;

    struct Transaction {
        address recipient;
        uint256 amount;
        bool executed;
        uint256 approvals;
    }

    Transaction[] public transactions;

    mapping(uint256 => mapping(address => bool))
        public approved;

    event GovernanceUpdated(
        address indexed governance
    );

    event TransactionSubmitted(
        uint256 indexed txId,
        address indexed recipient,
        uint256 amount
    );

    event TransactionApproved(
        uint256 indexed txId,
        address indexed owner
    );

    event TransactionExecuted(
        uint256 indexed txId
    );

    modifier onlyOwner() {
        require(
            msg.sender == owner,
            "Only contract owner"
        );
        _;
    }

    modifier onlyGovernance() {
        require(
            msg.sender == governance,
            "Only governance"
        );
        _;
    }

    modifier onlySigner() {
        require(
            isOwner[msg.sender],
            "Not multisig owner"
        );
        _;
    }

    modifier txExists(uint256 txId) {
        require(
            txId < transactions.length,
            "Transaction does not exist"
        );
        _;
    }

    modifier notExecuted(uint256 txId) {
        require(
            !transactions[txId].executed,
            "Already executed"
        );
        _;
    }

    constructor(
        address _treasury,
        address[] memory _owners,
        uint256 _required
    ) {
        owner = msg.sender;

        treasury = IVOTHTreasury(
            _treasury
        );

        require(
            _owners.length > 0,
            "Owners required"
        );

        require(
            _required > 0 &&
            _required <= _owners.length,
            "Invalid threshold"
        );

        for (
            uint256 i = 0;
            i < _owners.length;
            i++
        ) {
            address signer = _owners[i];

            require(
                signer != address(0),
                "Invalid owner"
            );

            require(
                !isOwner[signer],
                "Duplicate owner"
            );

            isOwner[signer] = true;

            owners.push(signer);
        }

        required = _required;
    }

    function setGovernance(
        address _governance
    )
        external
        onlyOwner
    {
        require(
            _governance != address(0),
            "Invalid governance"
        );

        governance = _governance;

        emit GovernanceUpdated(
            _governance
        );
    }

    function submitTransaction(
        address recipient,
        uint256 amount
    )
        external
        onlyGovernance
    {
        transactions.push(
            Transaction({
                recipient: recipient,
                amount: amount,
                executed: false,
                approvals: 0
            })
        );

        emit TransactionSubmitted(
            transactions.length - 1,
            recipient,
            amount
        );
    }

    function approveTransaction(
        uint256 txId
    )
        external
        onlySigner
        txExists(txId)
        notExecuted(txId)
    {
        require(
            !approved[txId][msg.sender],
            "Already approved"
        );

        approved[txId][msg.sender] = true;

        transactions[txId].approvals++;

        emit TransactionApproved(
            txId,
            msg.sender
        );
    }

    function executeTransaction(
        uint256 txId
    )
        external
        onlySigner
        txExists(txId)
        notExecuted(txId)
    {
        Transaction storage txn =
            transactions[txId];

        require(
            txn.approvals >= required,
            "Not enough approvals"
        );

        txn.executed = true;

        treasury.releaseFunds(
            payable(txn.recipient),
            txn.amount
        );

        emit TransactionExecuted(
            txId
        );
    }

    function getTransactionCount()
        external
        view
        returns (uint256)
    {
        return transactions.length;
    }
}