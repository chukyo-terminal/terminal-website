// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

package playground

import "regexp"

// 投稿に含まれる URL。
var urlPattern = regexp.MustCompile(`https?://[!-~]+`)

// Twitter での投稿の文字数を返す。半角文字は 1、全角文字と絵文字は 2、URL は長さにかかわらず 23 と数える。
// 複数のコードポイントを組み合わせた絵文字は、Twitter では 2 と数えるが、ここではその分だけ多く数える。
//
// https://docs.x.com/fundamentals/counting-characters
func weightedLength(text string) int {
	length := 23 * len(urlPattern.FindAllString(text, -1))
	for _, r := range urlPattern.ReplaceAllString(text, "") {
		switch {
		case r <= 0x10FF, 0x2000 <= r && r <= 0x200D, 0x2010 <= r && r <= 0x201F, 0x2032 <= r && r <= 0x2037:
			length++
		default:
			length += 2
		}
	}
	return length
}
