const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const devCerts = require("office-addin-dev-certs");
const { DefinePlugin } = require("webpack");
const { createManifest, readAddress, readSources } = require("./scripts/manifest");
const config = require("./addin.config.json");

module.exports = async (env, argv) => {
  const isDev = argv.mode !== "production";
  const sources = readSources(process.env.DICTIONARY_SOURCES || config.dictionarySources);
  const address = isDev ? "https://localhost:3000" : readAddress(process.env.ADDIN_URL || config.url);

  return {
    // Word 2016 and 2019 can show the pane in Internet Explorer 11, which needs ES5.
    target: ["web", "es5"],
    entry: {
      polyfills: "./src/polyfills.ts",
      taskpane: "./src/taskpane/index.ts",
      commands: "./src/commands/commands.ts",
    },
    output: {
      path: path.resolve(__dirname, "dist"),
      filename: "[name].js",
      clean: true,
    },
    resolve: {
      extensions: [".ts", ".js"],
    },
    module: {
      rules: [
        {
          test: /\.[jt]s$/,
          include: [path.resolve(__dirname, "src"), path.resolve(__dirname, "node_modules/vankatum")],
          use: {
            loader: "babel-loader",
            options: {
              presets: [
                ["@babel/preset-env", { targets: "ie 11", modules: false }],
                "@babel/preset-typescript",
              ],
            },
          },
        },
        {
          test: /\.css$/,
          use: ["style-loader", "css-loader"],
        },
      ],
    },
    plugins: [
      new DefinePlugin({ DICTIONARY_SOURCES: JSON.stringify(sources) }),
      new HtmlWebpackPlugin({
        filename: "taskpane.html",
        template: "./src/taskpane/taskpane.html",
        chunks: ["taskpane"],
        // The ribbon opens taskpane.html?action=…, so updates must not depend on the page address.
        hash: true,
      }),
      new HtmlWebpackPlugin({
        filename: "commands.html",
        template: "./src/commands/commands.html",
        chunks: ["commands"],
      }),
      new HtmlWebpackPlugin({
        filename: "nayiri.html",
        template: "./src/nayiri.html",
        chunks: [],
      }),
      new CopyWebpackPlugin({
        patterns: [
          { from: "assets", to: "assets" },
          // data/hyspell is the source of dictionary.txt and is not needed at run time.
          { from: "data/*.{txt,json}" },
          ...sources.map((name) => ({
            from: `data/lexicon/${name}`,
            to: `data/lexicon/${name}`,
            info: { minimized: true },
          })),
          { from: "data/spelling", to: "data/spelling" },
          { from: "LICENSE", to: "LICENSE.txt", toType: "file" },
          { from: "THIRD_PARTY_NOTICES.md" },
          {
            from: "licenses",
            to: "licenses",
            // This license is only for the data from Wiktionary.
            globOptions: { ignore: sources.includes("wiktionary") ? [] : ["**/CC-BY-SA-4.0.txt"] },
          },
          {
            from: "manifest.xml",
            transform: (content) => createManifest(content.toString(), address),
          },
        ],
      }),
    ],
    devServer: isDev
      ? {
          headers: { "Access-Control-Allow-Origin": "*" },
          server: { type: "https", options: await devCerts.getHttpsServerOptions() },
          port: 3000,
          hot: true,
        }
      : undefined,
    performance: { hints: false },
    devtool: isDev ? "source-map" : false,
  };
};
