import { network } from "hardhat";

async function main() {

    const connection =
        await network.connect("sepolia");

    const ethers =
        connection.ethers;

    const [deployer] =
        await ethers.getSigners();

    console.log(
        "\nDeploying VOTH..."
    );

    console.log(
        "Deployer:",
        deployer.address
    );

    // Treasury

    const Treasury =
        await ethers.getContractFactory(
            "VOTHTreasury"
        );

    const treasury =
        await Treasury.deploy();

    await treasury.waitForDeployment();

    const treasuryAddress =
        await treasury.getAddress();

    console.log(
        "Treasury:",
        treasuryAddress
    );

    // Governance

    const Governance =
        await ethers.getContractFactory(
            "VOTHGovernance"
        );

    const governance =
        await Governance.deploy(
            treasuryAddress
        );

    await governance.waitForDeployment();

    const governanceAddress =
        await governance.getAddress();

    console.log(
        "Governance:",
        governanceAddress
    );

    // MultiSig

    const MultiSig =
        await ethers.getContractFactory(
            "VOTHMultiSig"
        );

    const multisig =
        await MultiSig.deploy(
            treasuryAddress,
            [deployer.address],
            1
        );

    await multisig.waitForDeployment();

    const multisigAddress =
        await multisig.getAddress();

    console.log(
        "MultiSig:",
        multisigAddress
    );

    // Link Contracts

    console.log(
        "\nLinking contracts..."
    );

    await governance.setMultiSig(
        multisigAddress
    );

    await multisig.setGovernance(
        governanceAddress
    );

    await treasury.setMultiSig(
        multisigAddress
    );

    console.log(
        "Contracts linked successfully"
    );

    console.log(
        "\nVOTH Deployment Complete"
    );

    console.log(
        "Treasury:",
        treasuryAddress
    );

    console.log(
        "Governance:",
        governanceAddress
    );

    console.log(
        "MultiSig:",
        multisigAddress
    );
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});