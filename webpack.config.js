// webpack.config.js
import path from "node:path";
import HtmlWebpackPlugin from "html-webpack-plugin";

export default (_environment, argv) => {
  const mode = argv.mode ?? "development";
  const isProduction = mode === "production";

  return {
    mode,
    entry: "./src/gcg.js",
    output: {
      path: path.resolve(import.meta.dirname, "dist"),
      filename: "gcg.js",
      clean: true,
    },
    devtool: isProduction ? "source-map" : "eval-source-map",
    devServer: {
      static: "./dist",
      hot: true,
      proxy: [
        {
          context: ["/api"],
          target: "http://127.0.0.1:3000",
        },
      ],
    },
    module: {
      rules: [
        {
          test: /\.css$/i,
          use: ["style-loader", "css-loader"],
        },
        {
          test: /\.(png|svg|jpg|jpeg|gif)$/i,
          type: "asset/resource",
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: "./src/gcg.html",
        filename: "index.html",
      }),
    ],
  };
};
