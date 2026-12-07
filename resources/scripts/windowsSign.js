const { exec } = require("child_process");
const { promisify } = require("util");
const { basename } = require("path");
const chalk = require("chalk");

const execute = promisify(exec);

exports.default = async (configuration) => {
    const { WIN_YUBIKEY_PIN } = process.env;

    if (!WIN_YUBIKEY_PIN) {
        // Fork builds (CI) have no code signing certificate: ship unsigned
        console.log(
            ` ${chalk.yellow("·")} not signing ${basename(configuration.path)} (no WIN_YUBIKEY_PIN)`
        );
        return;
    }

    console.log(` ${chalk.greenBright("·")} ${basename(configuration.path)}`);

    const { stdout, stderr } = await execute(
        [
            "jsign",
            "--storetype YUBIKEY",
            `--storepass ${WIN_YUBIKEY_PIN}`,
            `--alias "X.509 Certificate for PIV Authentication"`,
            `"${configuration.path}"`
        ].join(" ")
    );

    console.log(stdout);
    if (stderr) {
        console.log(chalk.red(stderr));
    }
};
