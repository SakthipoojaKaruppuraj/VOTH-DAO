import { expect } from "chai";
import { network } from "hardhat";

describe("VOTH DAO", function () {

    it("Should deploy all contracts", async function () {

        const connection = await network.connect();
        const ethers = connection.ethers;

        const [
            admin,
            donor1,
            donor2,
            trustee1,
            trustee2,
            trustee3
        ] = await ethers.getSigners();

        const Treasury =
            await ethers.getContractFactory(
                "VOTHTreasury"
            );

        const treasury =
            await Treasury.deploy();

        await treasury.waitForDeployment();

        const Governance =
            await ethers.getContractFactory(
                "VOTHGovernance"
            );

        const governance =
            await Governance.deploy(
                await treasury.getAddress()
            );

        await governance.waitForDeployment();

        const MultiSig =
            await ethers.getContractFactory(
                "VOTHMultiSig"
            );

        const multisig =
            await MultiSig.deploy(
                await treasury.getAddress(),
                [
                    trustee1.address,
                    trustee2.address,
                    trustee3.address
                ],
                2
            );

        await multisig.waitForDeployment();

        await governance.setMultiSig(
            await multisig.getAddress()
        );

        await multisig.setGovernance(
            await governance.getAddress()
        );

        await treasury.setMultiSig(
            await multisig.getAddress()
        );

        expect(
            await treasury.multisig()
        ).to.equal(
            await multisig.getAddress()
        );

        expect(
            await multisig.governance()
        ).to.equal(
            await governance.getAddress()
        );
    });

    it("Should accept donations", async function () {

        const connection =
            await network.connect();

        const ethers =
            connection.ethers;

        const [
            admin,
            donor1,
            donor2
        ] = await ethers.getSigners();

        const Treasury =
            await ethers.getContractFactory(
                "VOTHTreasury"
            );

        const treasury =
            await Treasury.deploy();

        await treasury.waitForDeployment();

        await treasury.connect(donor1).donate({
            value: ethers.parseEther("1")
        });

        await treasury.connect(donor2).donate({
            value: ethers.parseEther("2")
        });

        expect(
            await treasury.donorCount()
        ).to.equal(2n);

        expect(
            await treasury.totalDonations()
        ).to.equal(
            ethers.parseEther("3")
        );

        expect(
            await treasury.getTreasuryBalance()
        ).to.equal(
            ethers.parseEther("3")
        );
    });

    it("Should complete full DAO workflow", async function () {

        const connection =
            await network.connect();

        const ethers =
            connection.ethers;

        const [
            admin,
            donor1,
            donor2,
            trustee1,
            trustee2,
            trustee3,
            recipient
        ] = await ethers.getSigners();

        const Treasury =
            await ethers.getContractFactory(
                "VOTHTreasury"
            );

        const treasury =
            await Treasury.deploy();

        await treasury.waitForDeployment();

        const Governance =
            await ethers.getContractFactory(
                "VOTHGovernance"
            );

        const governance =
            await Governance.deploy(
                await treasury.getAddress()
            );

        await governance.waitForDeployment();

        const MultiSig =
            await ethers.getContractFactory(
                "VOTHMultiSig"
            );

        const multisig =
            await MultiSig.deploy(
                await treasury.getAddress(),
                [
                    trustee1.address,
                    trustee2.address,
                    trustee3.address
                ],
                2
            );

        await multisig.waitForDeployment();

        await governance.setMultiSig(
            await multisig.getAddress()
        );

        await multisig.setGovernance(
            await governance.getAddress()
        );

        await treasury.setMultiSig(
            await multisig.getAddress()
        );

        await treasury.connect(donor1).donate({
            value: ethers.parseEther("1")
        });

        await treasury.connect(donor2).donate({
            value: ethers.parseEther("2")
        });

        const treasuryBalanceBefore =
            await treasury.getTreasuryBalance();

        await governance.createProposal(
            "School Supplies",
            "Purchase notebooks",
            recipient.address,
            ethers.parseEther("1")
        );

        await governance
            .connect(donor1)
            .vote(0, true);

        await governance
            .connect(donor2)
            .vote(0, true);

        await governance.approveProposal(0);

        expect(
            await multisig.getTransactionCount()
        ).to.equal(1n);

        await multisig
            .connect(trustee1)
            .approveTransaction(0);

        await multisig
            .connect(trustee2)
            .approveTransaction(0);

        const recipientBalanceBefore =
            await ethers.provider.getBalance(
                recipient.address
            );

        await multisig
            .connect(trustee1)
            .executeTransaction(0);

        const treasuryBalanceAfter =
            await treasury.getTreasuryBalance();

        const recipientBalanceAfter =
            await ethers.provider.getBalance(
                recipient.address
            );

        expect(
            treasuryBalanceAfter
        ).to.equal(
            treasuryBalanceBefore -
            ethers.parseEther("1")
        );

        expect(
            recipientBalanceAfter
        ).to.equal(
            recipientBalanceBefore +
            ethers.parseEther("1")
        );
    });

});