// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IVOTHTreasury {
    function isDonor(address donor)
        external
        view
        returns (bool);
}

interface IVOTHMultiSig {
    function submitTransaction(
        address recipient,
        uint256 amount
    ) external;
}

contract VOTHGovernance {

    IVOTHTreasury public treasury;

    IVOTHMultiSig public multisig;

    address public owner;

    address public ngoAdmin;

    struct Proposal {
        uint256 id;
        string title;
        string description;
        address recipient;
        uint256 amount;
        uint256 yesVotes;
        uint256 noVotes;
        bool approved;
        bool executed;
    }

    Proposal[] public proposals;

    mapping(uint256 => mapping(address => bool))
        public hasVoted;

    event MultiSigUpdated(
        address indexed multisig
    );

    event ProposalCreated(
        uint256 indexed proposalId,
        string title,
        uint256 amount
    );

    event ProposalApproved(
        uint256 indexed proposalId
    );

    event Voted(
        uint256 indexed proposalId,
        address indexed voter,
        bool support
    );

    modifier onlyOwner() {
        require(
            msg.sender == owner,
            "Only owner"
        );
        _;
    }

    modifier onlyAdmin() {
        require(
            msg.sender == ngoAdmin,
            "Only NGO admin"
        );
        _;
    }

    constructor(
        address _treasury
    ) {
        treasury =
            IVOTHTreasury(_treasury);

        owner = msg.sender;

        ngoAdmin = msg.sender;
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

        multisig =
            IVOTHMultiSig(_multisig);

        emit MultiSigUpdated(
            _multisig
        );
    }

    function createProposal(
        string memory _title,
        string memory _description,
        address _recipient,
        uint256 _amount
    )
        external
        onlyAdmin
    {
        require(
            _recipient != address(0),
            "Invalid recipient"
        );

        require(
            _amount > 0,
            "Invalid amount"
        );

        proposals.push(
            Proposal({
                id: proposals.length,
                title: _title,
                description: _description,
                recipient: _recipient,
                amount: _amount,
                yesVotes: 0,
                noVotes: 0,
                approved: false,
                executed: false
            })
        );

        emit ProposalCreated(
            proposals.length - 1,
            _title,
            _amount
        );
    }

    function vote(
        uint256 proposalId,
        bool support
    )
        external
    {
        require(
            proposalId < proposals.length,
            "Invalid proposal"
        );

        require(
            treasury.isDonor(msg.sender),
            "Only donors can vote"
        );

        require(
            !hasVoted[proposalId][msg.sender],
            "Already voted"
        );

        Proposal storage proposal =
            proposals[proposalId];

        require(
            !proposal.approved,
            "Proposal already approved"
        );

        hasVoted[proposalId][msg.sender] = true;

        if (support) {
            proposal.yesVotes++;
        } else {
            proposal.noVotes++;
        }

        emit Voted(
            proposalId,
            msg.sender,
            support
        );
    }

    function approveProposal(
        uint256 proposalId
    )
        external
        onlyAdmin
    {
        require(
            proposalId < proposals.length,
            "Invalid proposal"
        );

        require(
            address(multisig) != address(0),
            "Multisig not set"
        );

        Proposal storage proposal =
            proposals[proposalId];

        require(
            !proposal.approved,
            "Already approved"
        );

        require(
            !proposal.executed,
            "Already executed"
        );

        require(
            proposal.yesVotes + proposal.noVotes > 0,
            "No votes cast"
        );

        require(
            proposal.yesVotes >
            proposal.noVotes,
            "Proposal rejected"
        );

        proposal.approved = true;

        multisig.submitTransaction(
            proposal.recipient,
            proposal.amount
        );

        emit ProposalApproved(
            proposalId
        );
    }

    function getProposal(
        uint256 proposalId
    )
        external
        view
        returns (
            uint256 id,
            string memory title,
            string memory description,
            address recipient,
            uint256 amount,
            uint256 yesVotes,
            uint256 noVotes,
            bool approved,
            bool executed
        )
    {
        Proposal memory proposal =
            proposals[proposalId];

        return (
            proposal.id,
            proposal.title,
            proposal.description,
            proposal.recipient,
            proposal.amount,
            proposal.yesVotes,
            proposal.noVotes,
            proposal.approved,
            proposal.executed
        );
    }

    function getProposalCount()
        external
        view
        returns (uint256)
    {
        return proposals.length;
    }
}